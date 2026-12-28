import { createHmac } from 'node:crypto'
import type { AcceptInviteRequest, LoginRequest } from '@cms4vr/contracts'
import { hashPassword, verifyPassword } from '@cms4vr/db'
import { Inject, Injectable } from '@nestjs/common'
import { ApiError } from '../common/api-error'
import { APP_CONFIG, type AppConfig } from '../config/config'
import { SystemDb } from '../database/system-db'
import { SessionService, type Session } from './session.service'
import { hashToken, newToken } from './tokens'

const WINDOW_MS = 15 * 60 * 1000
/** Số lần sai tối đa trong 15 phút */
export const LIMITS = { emailAndIp: 5, email: 20, ip: 50 }

@Injectable()
export class AuthService {
  // Vẫn băm khi email không tồn tại để thời gian phản hồi không tiết lộ tài khoản nào có thật
  private readonly dummyHash = hashPassword(newToken())

  constructor(
    private readonly system: SystemDb,
    private readonly sessions: SessionService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async login({ email, password }: LoginRequest, ip: string, userAgent?: string): Promise<Session> {
    const db = this.system.client
    const ipHash = createHmac('sha256', this.config.jwtSecret).update(ip).digest('hex')
    // Ghi trước rồi mới đếm để các yêu cầu song song không cùng lọt qua giới hạn
    const attempt = await db.loginAttempt.create({ data: { email, ipHash, success: false } })
    const failed = { success: false, createdAt: { gt: new Date(Date.now() - WINDOW_MS) } }
    const [both, byEmail, byIp] = await Promise.all([
      db.loginAttempt.count({ where: { ...failed, email, ipHash } }),
      db.loginAttempt.count({ where: { ...failed, email } }),
      db.loginAttempt.count({ where: { ...failed, ipHash } }),
    ])
    if (both > LIMITS.emailAndIp || byEmail > LIMITS.email || byIp > LIMITS.ip) {
      // Không tính lần bị chặn, để thời gian khóa không bị kéo dài mãi
      await db.loginAttempt.delete({ where: { id: attempt.id } })
      throw new ApiError('RATE_LIMITED', 'Thử quá nhiều lần. Vui lòng đợi 15 phút.')
    }

    const account = await db.user.findUnique({ where: { email } })
    const valid = await verifyPassword(account?.passwordHash ?? (await this.dummyHash), password)
    const user = account?.passwordHash && valid ? await this.sessions.loadUser(account.id) : null
    if (!user) throw new ApiError('UNAUTHENTICATED', 'Email hoặc mật khẩu không đúng')

    await db.loginAttempt.update({ where: { id: attempt.id }, data: { success: true } })
    await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } })
    return this.sessions.start(user, userAgent)
  }

  async acceptInvite({ token, password, name }: AcceptInviteRequest, userAgent?: string): Promise<Session> {
    const invalid = () => new ApiError('VALIDATION_FAILED', 'Link mời không còn hiệu lực')
    const passwordHash = await hashPassword(password)
    const userId = await this.system.client.$transaction(async (tx) => {
      const invite = await tx.invite.findUnique({ where: { tokenHash: hashToken(token) } })
      if (!invite) throw invalid()
      const claimed = await tx.invite.updateMany({
        where: { id: invite.id, acceptedAt: null, expiresAt: { gt: new Date() } },
        data: { acceptedAt: new Date() },
      })
      const activated = await tx.user.updateMany({
        where: { id: invite.userId, status: 'INVITED' },
        data: { passwordHash, status: 'ACTIVE', name, lastLoginAt: new Date() },
      })
      if (claimed.count !== 1 || activated.count !== 1) throw invalid()
      return invite.userId
    })
    const user = await this.sessions.loadUser(userId)
    if (!user) throw invalid()
    return this.sessions.start(user, userAgent)
  }
}
