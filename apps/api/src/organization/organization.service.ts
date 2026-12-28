import type {
  CreateOrganizationRequest,
  Organization,
  OrganizationListQuery,
  Page,
  UpdateOrganizationRequest,
} from '@cms4vr/contracts'
import type { Organization as Row, RequestScope } from '@cms4vr/db'
import { Injectable } from '@nestjs/common'
import type { z } from 'zod'
import { ApiError } from '../common/api-error'
import { listArgs } from '../common/list'
import { ScopedDbService } from '../database/scoped-db.service'

const toDto = (o: Row): Organization => ({
  id: o.id,
  name: o.name,
  slug: o.slug,
  status: o.status,
  storageQuotaBytes: Number(o.storageQuotaBytes),
  storageUsedBytes: Number(o.storageUsedBytes),
  projectQuota: o.projectQuota,
  createdAt: o.createdAt.toISOString(),
})

@Injectable()
export class OrganizationService {
  constructor(private readonly dbs: ScopedDbService) {}

  async list(scope: RequestScope, query: z.output<typeof OrganizationListQuery>): Promise<Page<Organization>> {
    const db = this.dbs.for(scope)
    const where = {
      status: query.status,
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' as const } },
              { slug: { contains: query.q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    }
    const [rows, total] = await Promise.all([
      db.organization.findMany({ where, ...listArgs(query, ['name', 'createdAt']) }),
      db.organization.count({ where }),
    ])
    return { items: rows.map(toDto), page: query.page, pageSize: query.pageSize, total }
  }

  async get(scope: RequestScope, id: string): Promise<Organization> {
    const row = await this.dbs.for(scope).organization.findUnique({ where: { id } })
    if (!row) throw new ApiError('NOT_FOUND', 'Không tìm thấy tổ chức')
    return toDto(row)
  }

  async create(scope: RequestScope, input: CreateOrganizationRequest): Promise<Organization> {
    const db = this.dbs.for(scope)
    const row = await db.organization.create({
      data: { ...input, storageQuotaBytes: BigInt(input.storageQuotaBytes) },
    })
    await this.audit(scope, 'organization.create', row.id, input)
    return toDto(row)
  }

  async update(scope: RequestScope, id: string, input: UpdateOrganizationRequest): Promise<Organization> {
    const { storageQuotaBytes, ...rest } = input
    const row = await this.dbs.for(scope).organization.update({
      where: { id },
      data: { ...rest, ...(storageQuotaBytes === undefined ? {} : { storageQuotaBytes: BigInt(storageQuotaBytes) }) },
    })
    await this.audit(scope, 'organization.update', id, input)
    return toDto(row)
  }

  async remove(scope: RequestScope, id: string): Promise<void> {
    // Database chặn xóa khi còn user, project hay media (IN_USE)
    await this.dbs.for(scope).organization.delete({ where: { id } })
    await this.audit(scope, 'organization.delete', id, {})
  }

  private async audit(scope: RequestScope, action: string, id: string, data: object): Promise<void> {
    await this.dbs.for(scope).auditLog.create({
      data: { actorId: scope.userId, organizationId: id, action, entityType: 'Organization', entityId: id, data },
    })
  }
}
