import {
  canManageUser,
  type CreateUserRequest,
  type InviteResponse,
  type InviteUserRequest,
  type Page,
  type Role,
  type UpdateUserRequest,
  type User,
  type UserListQuery,
} from '@cms4vr/contracts'
import { hashPassword, type Prisma, type RequestScope, type ScopedDb } from '@cms4vr/db'
import { Inject, Injectable } from '@nestjs/common'
import type { z } from 'zod'
import { hashToken, newToken } from '../auth/tokens'
import { ApiError } from '../common/api-error'
import { listArgs } from '../common/list'
import { APP_CONFIG, type AppConfig } from '../config/config'
import { ScopedDbService } from '../database/scoped-db.service'

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000

const include = { organization: { select: { name: true } } } satisfies Prisma.UserInclude
type Row = Prisma.UserGetPayload<{ include: typeof include }>

const toDto = (u: Row): User => ({
  id: u.id,
  email: u.email,
  name: u.name,
  role: u.role,
  organizationId: u.organizationId,
  organizationName: u.organization?.name ?? null,
  status: u.status,
  locale: u.locale,
  lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
  createdAt: u.createdAt.toISOString(),
})

const forbidden = (message = 'Bạn không được quản lý tài khoản này') => new ApiError('FORBIDDEN', message)

@Injectable()
export class UserService {
  constructor(
    private readonly dbs: ScopedDbService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async list(scope: RequestScope, query: z.output<typeof UserListQuery>): Promise<Page<User>> {
    const db = this.dbs.for(scope)
    const where: Prisma.UserWhereInput = {
      role: query.role,
      status: query.status,
      organizationId: query.organizationId,
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' } },
              { email: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    }
    const [rows, total] = await Promise.all([
      db.user.findMany({ where, include, ...listArgs(query, ['name', 'email', 'createdAt', 'lastLoginAt']) }),
      db.user.count({ where }),
    ])
    return { items: rows.map(toDto), page: query.page, pageSize: query.pageSize, total }
  }

  async get(scope: RequestScope, id: string): Promise<User> {
    return toDto(await this.find(this.dbs.for(scope), id))
  }

  async create(scope: RequestScope, input: z.output<typeof CreateUserRequest>): Promise<User> {
    this.assertCanManage(scope, input.role)
    const db = this.dbs.for(scope)
    const { password, ...data } = input
    const row = await db.user.create({
      data: { ...data, passwordHash: await hashPassword(password), status: 'ACTIVE' },
      include,
    })
    await this.audit(db, scope, 'user.create', row, data)
    return toDto(row)
  }

  /** Mời mới, hoặc cấp lại link cho tài khoản chưa nhận lời mời (link cũ hết hiệu lực) */
  async invite(
    scope: RequestScope,
    input: z.output<typeof InviteUserRequest>,
  ): Promise<InviteResponse> {
    this.assertCanManage(scope, input.role)
    const db = this.dbs.for(scope)
    const existing = await db.user.findUnique({ where: { email: input.email }, include })
    if (existing) {
      const same =
        existing.role === input.role && existing.organizationId === (input.organizationId ?? null)
      if (existing.status !== 'INVITED' || !same) throw new ApiError('IN_USE', 'Email này đã có tài khoản')
    }
    const row = existing ?? (await db.user.create({ data: { ...input, status: 'INVITED' }, include }))
    const token = newToken()
    const expiresAt = new Date(Date.now() + INVITE_TTL_MS)
    await db.$transaction([
      db.invite.deleteMany({ where: { userId: row.id, acceptedAt: null } }),
      db.invite.create({ data: { userId: row.id, tokenHash: hashToken(token), expiresAt } }),
    ])
    await this.audit(db, scope, 'user.invite', row, { email: input.email, role: input.role })
    // Token nằm sau dấu # nên không bị ghi vào log của server
    const inviteUrl = `${this.config.adminUrl}/accept-invite#token=${token}`
    return { user: toDto(row), inviteUrl, expiresAt: expiresAt.toISOString() }
  }

  async update(scope: RequestScope, id: string, input: UpdateUserRequest): Promise<User> {
    const db = this.dbs.for(scope)
    const target = await this.find(db, id)
    const self = id === scope.userId
    if (!self) this.assertCanManage(scope, target.role)
    if (self && (input.role !== undefined || input.status !== undefined)) {
      throw forbidden('Không tự đổi role hay khóa tài khoản của mình được')
    }
    if (input.role && input.role !== target.role) {
      this.assertCanManage(scope, input.role)
      if (input.role === 'CLIENT' || target.role === 'CLIENT') {
        throw new ApiError('VALIDATION_FAILED', 'Không chuyển đổi giữa Client và nhân viên; hãy tạo tài khoản mới', [
          { path: 'role', message: 'Không đổi được' },
        ])
      }
    }
    const { password, ...data } = input
    if (data.status === 'ACTIVE' && !target.passwordHash && !password) {
      throw new ApiError('VALIDATION_FAILED', 'Tài khoản chưa đặt mật khẩu; hãy gửi lại link mời', [
        { path: 'status', message: 'Chưa có mật khẩu' },
      ])
    }
    const row = await db.user.update({
      where: { id },
      data: { ...data, ...(password ? { passwordHash: await hashPassword(password) } : {}) },
      include,
    })
    if (data.status === 'DISABLED' || password) {
      await db.refreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } })
      await db.invite.deleteMany({ where: { userId: id, acceptedAt: null } })
    }
    await this.audit(db, scope, 'user.update', row, { ...data, passwordChanged: Boolean(password) })
    return toDto(row)
  }

  async remove(scope: RequestScope, id: string): Promise<void> {
    if (id === scope.userId) throw forbidden('Không tự xóa tài khoản của mình được')
    const db = this.dbs.for(scope)
    const target = await this.find(db, id)
    this.assertCanManage(scope, target.role)
    // Tài khoản đã tạo project thì database chặn (IN_USE): khóa tài khoản thay vì xóa
    await db.user.delete({ where: { id } })
    await this.audit(db, scope, 'user.delete', target, { email: target.email })
  }

  private assertCanManage(scope: RequestScope, role: Role): void {
    if (!canManageUser(scope.role, role)) throw forbidden()
  }

  private async find(db: ScopedDb, id: string) {
    const row = await db.user.findUnique({ where: { id }, include })
    if (!row) throw new ApiError('NOT_FOUND', 'Không tìm thấy người dùng')
    return row
  }

  private async audit(db: ScopedDb, scope: RequestScope, action: string, user: Row, data: object): Promise<void> {
    await db.auditLog.create({
      data: {
        actorId: scope.userId,
        organizationId: user.organizationId,
        action,
        entityType: 'User',
        entityId: user.id,
        data,
      },
    })
  }
}
