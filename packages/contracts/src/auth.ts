import { z } from 'zod'
import { Id } from './common'
import { Role } from './permissions'
import { PageQuery } from './rest'

export const Email = z.string().trim().toLowerCase().pipe(z.email('Email không hợp lệ').max(254))
export const Password = z.string().min(10, 'Mật khẩu tối thiểu 10 ký tự').max(200)
export const UserStatus = z.enum(['INVITED', 'ACTIVE', 'DISABLED'])
export type UserStatus = z.infer<typeof UserStatus>
export const OrganizationStatus = z.enum(['ACTIVE', 'SUSPENDED'])
export type OrganizationStatus = z.infer<typeof OrganizationStatus>
export const UiLocale = z.enum(['vi', 'en'])

// ── Đăng nhập ──
export const LoginRequest = z.object({ email: Email, password: z.string().min(1).max(200) })
export type LoginRequest = z.infer<typeof LoginRequest>

export const AcceptInviteRequest = z.object({
  token: z.string().min(20).max(200),
  password: Password,
  name: z.string().trim().min(1).max(100).optional(),
})
export type AcceptInviteRequest = z.infer<typeof AcceptInviteRequest>

// ── Organization ──
const orgName = z.string().trim().min(1, 'Nhập tên tổ chức').max(100)
const orgSlug = z.string().regex(/^[a-z0-9-]{2,50}$/, 'Chỉ gồm chữ thường, số và dấu gạch ngang')
/** Byte, gửi dạng số nguyên an toàn */
const quotaBytes = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
const projectQuota = z.number().int().min(0).max(100_000)

export const CreateOrganizationRequest = z.object({
  name: orgName,
  slug: orgSlug,
  storageQuotaBytes: quotaBytes,
  projectQuota,
})
export type CreateOrganizationRequest = z.infer<typeof CreateOrganizationRequest>

export const UpdateOrganizationRequest = CreateOrganizationRequest.partial().extend({
  status: OrganizationStatus.optional(),
})
export type UpdateOrganizationRequest = z.infer<typeof UpdateOrganizationRequest>

export const Organization = z.object({
  id: Id,
  name: z.string(),
  slug: z.string(),
  status: OrganizationStatus,
  storageQuotaBytes: z.number(),
  storageUsedBytes: z.number(),
  projectQuota: z.number(),
  createdAt: z.iso.datetime(),
})
export type Organization = z.infer<typeof Organization>

// ── Người dùng ──
const userName = z.string().trim().min(1, 'Nhập họ tên').max(100)
const clientNeedsOrg = (v: { role: z.infer<typeof Role>; organizationId?: string }) =>
  (v.role === 'CLIENT') === Boolean(v.organizationId)
const orgRule = { message: 'Chỉ tài khoản Client thuộc một tổ chức', path: ['organizationId'] }

const userInput = z.object({
  email: Email,
  name: userName,
  role: Role,
  organizationId: Id.optional(),
  locale: UiLocale.default('vi'),
})

export const InviteUserRequest = userInput.refine(clientNeedsOrg, orgRule)
export type InviteUserRequest = z.input<typeof InviteUserRequest>

export const CreateUserRequest = userInput.extend({ password: Password }).refine(clientNeedsOrg, orgRule)
export type CreateUserRequest = z.input<typeof CreateUserRequest>

/** organizationId không đổi được; chỉ đổi role giữa các role nhân viên */
export const UpdateUserRequest = z.object({
  name: userName.optional(),
  role: Role.optional(),
  status: z.enum(['ACTIVE', 'DISABLED']).optional(),
  locale: UiLocale.optional(),
  password: Password.optional(),
})
export type UpdateUserRequest = z.infer<typeof UpdateUserRequest>

export const User = z.object({
  id: Id,
  email: z.string(),
  name: z.string(),
  role: Role,
  organizationId: Id.nullable(),
  organizationName: z.string().nullable(),
  status: UserStatus,
  locale: z.string(),
  lastLoginAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
})
export type User = z.infer<typeof User>

export const InviteResponse = z.object({ user: User, inviteUrl: z.string(), expiresAt: z.iso.datetime() })
export type InviteResponse = z.infer<typeof InviteResponse>

export const Me = z.object({
  id: Id,
  email: z.string(),
  name: z.string(),
  role: Role,
  locale: z.string(),
  organization: z.object({ id: Id, name: z.string() }).nullable(),
})
export type Me = z.infer<typeof Me>

export const AuthResponse = z.object({ accessToken: z.string(), user: Me })
export type AuthResponse = z.infer<typeof AuthResponse>

export const OrganizationListQuery = PageQuery.extend({ status: OrganizationStatus.optional() })
export const UserListQuery = PageQuery.extend({
  role: Role.optional(),
  status: UserStatus.optional(),
  organizationId: Id.optional(),
})
