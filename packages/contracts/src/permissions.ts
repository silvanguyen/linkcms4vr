import { z } from 'zod'

export const Role = z.enum(['SUPER_ADMIN', 'ADMIN', 'EDITOR', 'CLIENT'])
export type Role = z.infer<typeof Role>

export const ProjectAccess = z.enum(['VIEW', 'EDIT'])
export type ProjectAccess = z.infer<typeof ProjectAccess>

export const isAdminRole = (role: Role) => role === 'SUPER_ADMIN' || role === 'ADMIN'
export const isStaffRole = (role: Role) => role !== 'CLIENT'

const ALL: readonly Role[] = ['SUPER_ADMIN', 'ADMIN', 'EDITOR', 'CLIENT']
const ADMINS: readonly Role[] = ['SUPER_ADMIN', 'ADMIN']

/**
 * Ma trận quyền (CONTRACTS.md §6) ở mức role. Điều kiện theo project được gán và theo organization
 * do lớp dữ liệu (packages/db) và ProjectAccessGuard kiểm thêm.
 */
export const PERMISSIONS = {
  'admins.manage': ['SUPER_ADMIN'],
  'users.manage': ADMINS,
  'organizations.manage': ADMINS,
  'audit.view': ADMINS,
  'projects.create': ['SUPER_ADMIN', 'ADMIN', 'CLIENT'],
  'projects.view': ALL,
  'projects.edit': ALL,
  'projects.publish': ALL,
  'projects.delete': ['SUPER_ADMIN', 'ADMIN', 'CLIENT'],
  'projects.assignMembers': ADMINS,
  'media.use': ALL,
  'skins.select': ALL,
  'skins.code': ADMINS,
  'advancedXml': ADMINS,
  'menus.view': ALL,
  'menus.editGlobal': ADMINS,
  'tour.exportZip': ADMINS,
  'leads.manage': ALL,
  'analytics.view': ALL,
  'system.settings': ['SUPER_ADMIN'],
} as const satisfies Record<string, readonly Role[]>

export type Permission = keyof typeof PERMISSIONS

export const can = (role: Role, permission: Permission): boolean =>
  (PERMISSIONS[permission] as readonly Role[]).includes(role)

/** Role nào được tạo/sửa tài khoản có role nào */
export const canManageUser = (actor: Role, target: Role): boolean =>
  can(actor, isAdminRole(target) ? 'admins.manage' : 'users.manage')
