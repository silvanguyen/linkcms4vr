import type { Permission } from '@cms4vr/contracts'
import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common'
import type { AuthRequest } from './auth.types'

/** Mặc định mọi route đều cần đăng nhập; chỉ route gắn @Public mới mở */
export const PUBLIC_KEY = 'cms4vr:public'
export const Public = () => SetMetadata(PUBLIC_KEY, true)

export const PERMISSION_KEY = 'cms4vr:permission'
export const RequirePermission = (permission: Permission) => SetMetadata(PERMISSION_KEY, permission)

export const PROJECT_ACCESS_KEY = 'cms4vr:project-access'
/** Route có :projectId. 'view' = được gán là đủ, 'edit' = cần quyền sửa. Dùng kèm ProjectAccessGuard */
export const RequireProjectAccess = (mode: 'view' | 'edit') => SetMetadata(PROJECT_ACCESS_KEY, mode)

const authOf = (context: ExecutionContext) => context.switchToHttp().getRequest<AuthRequest>().auth!

export const CurrentScope = createParamDecorator((_: unknown, context: ExecutionContext) => authOf(context).scope)
export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext) => authOf(context).user)
