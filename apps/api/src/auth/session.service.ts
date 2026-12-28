import { randomUUID } from 'node:crypto'
import type { AuthResponse, Me } from '@cms4vr/contracts'
import { Injectable } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { ApiError } from '../common/api-error'
import { SystemDb } from '../database/system-db'
import type { AuthContext } from './auth.types'
import { hashToken, newToken } from './tokens'

export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000

export interface Session extends AuthResponse {
  refreshToken: string
}

const expired = () => new ApiError('UNAUTHENTICATED', 'Phiên đăng nhập đã hết hạn')

@Injectable()
export class SessionService {
  constructor(
    private readonly system: SystemDb,
    private readonly jwt: JwtService,
  ) {}

  /** null nếu tài khoản không tồn tại, bị khóa hoặc tổ chức bị tạm ngưng */
  async loadUser(userId: string): Promise<Me | null> {
    const user = await this.system.client.user.findUnique({
      where: { id: userId },
      include: { organization: true },
    })
    if (!user || user.status !== 'ACTIVE') return null
    if (user.organization && user.organization.status !== 'ACTIVE') return null
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      locale: user.locale,
      organization: user.organization ? { id: user.organization.id, name: user.organization.name } : null,
    }
  }

  /** Đọc lại tài khoản mỗi request để khóa tài khoản hay đổi role có hiệu lực ngay */
  async authenticate(accessToken: string): Promise<AuthContext | null> {
    let userId: string
    try {
      userId = (await this.jwt.verifyAsync<{ sub: string }>(accessToken, { algorithms: ['HS256'] })).sub
    } catch {
      return null
    }
    const user = await this.loadUser(userId)
    if (!user) return null
    return { user, scope: { userId: user.id, role: user.role, organizationId: user.organization?.id } }
  }

  async start(user: Me, userAgent: string | undefined, familyId: string = randomUUID()): Promise<Session> {
    const refreshToken = newToken()
    await this.system.client.refreshToken.create({
      data: {
        userId: user.id,
        familyId,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
        userAgent: userAgent?.slice(0, 300),
      },
    })
    return { user, refreshToken, accessToken: await this.jwt.signAsync({ sub: user.id }) }
  }

  /** Xoay vòng: mỗi refresh token dùng một lần. Dùng lại token cũ thì thu hồi cả chuỗi. */
  async rotate(refreshToken: string, userAgent: string | undefined): Promise<Session> {
    const db = this.system.client
    const current = await db.refreshToken.findUnique({ where: { tokenHash: hashToken(refreshToken) } })
    if (!current) throw expired()
    const claimed = await db.refreshToken.updateMany({
      where: { id: current.id, revokedAt: null },
      data: { revokedAt: new Date() },
    })
    if (claimed.count === 0) {
      await this.revokeFamily(current.familyId)
      throw expired()
    }
    const user = current.expiresAt > new Date() ? await this.loadUser(current.userId) : null
    if (!user) throw expired()
    const session = await this.start(user, userAgent, current.familyId)
    const next = await db.refreshToken.findUniqueOrThrow({ where: { tokenHash: hashToken(session.refreshToken) } })
    await db.refreshToken.update({ where: { id: current.id }, data: { replacedById: next.id } })
    return session
  }

  async end(refreshToken: string): Promise<void> {
    const current = await this.system.client.refreshToken.findUnique({
      where: { tokenHash: hashToken(refreshToken) },
    })
    if (current) await this.revokeFamily(current.familyId)
  }

  private async revokeFamily(familyId: string): Promise<void> {
    await this.system.client.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    })
  }
}
