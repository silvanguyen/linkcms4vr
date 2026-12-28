import { can, type Permission } from '@cms4vr/contracts'
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { ApiError } from '../common/api-error'
import type { AuthRequest } from './auth.types'
import { PERMISSION_KEY, PUBLIC_KEY } from './decorators'
import { SessionService } from './session.service'

/** Guard toàn cục: xác thực access token rồi kiểm quyền theo role */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()]
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, targets)) return true

    const request = context.switchToHttp().getRequest<AuthRequest>()
    const [type, token] = request.headers.authorization?.split(' ') ?? []
    const auth = type === 'Bearer' && token ? await this.sessions.authenticate(token) : null
    if (!auth) throw new ApiError('UNAUTHENTICATED', 'Phiên đăng nhập đã hết hạn')
    request.auth = auth

    const permission = this.reflector.getAllAndOverride<Permission>(PERMISSION_KEY, targets)
    if (permission && !can(auth.scope.role, permission)) {
      throw new ApiError('FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này')
    }
    return true
  }
}
