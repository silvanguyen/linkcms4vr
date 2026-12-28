import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common'
import type { Request } from 'express'
import { ApiError } from '../common/api-error'
import { APP_CONFIG, type AppConfig } from '../config/config'

/**
 * Các route dùng cookie chỉ nhận yêu cầu từ admin. Khi dev, viewer (chạy mã skin) cùng "site" với API
 * nên SameSite không đủ để chặn.
 */
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const origin = context.switchToHttp().getRequest<Request>().headers.origin
    if (origin && origin !== this.config.adminUrl) throw new ApiError('FORBIDDEN', 'Origin không được phép')
    return true
  }
}
