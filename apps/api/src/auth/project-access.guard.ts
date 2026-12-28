import { Id, isAdminRole } from '@cms4vr/contracts'
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { ApiError } from '../common/api-error'
import { ScopedDbService } from '../database/scoped-db.service'
import type { AuthRequest } from './auth.types'
import { PROJECT_ACCESS_KEY } from './decorators'

/** Guard theo project được gán. Project ngoài phạm vi trả 404; thiếu quyền sửa trả 403. */
@Injectable()
export class ProjectAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly dbs: ScopedDbService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const mode = this.reflector.getAllAndOverride<'view' | 'edit'>(PROJECT_ACCESS_KEY, [
      context.getHandler(),
      context.getClass(),
    ])
    const request = context.switchToHttp().getRequest<AuthRequest>()
    const { scope } = request.auth!
    const id = Id.safeParse(request.params.projectId)
    const db = this.dbs.for(scope)
    if (!id.success || (await db.project.count({ where: { id: id.data, deletedAt: null } })) === 0) {
      throw new ApiError('NOT_FOUND', 'Không tìm thấy')
    }
    if (mode === 'edit' && !isAdminRole(scope.role)) {
      const editable = await db.projectMember.count({
        where: { projectId: id.data, userId: scope.userId, access: 'EDIT' },
      })
      if (editable === 0) throw new ApiError('FORBIDDEN', 'Bạn chỉ có quyền xem project này')
    }
    return true
  }
}
