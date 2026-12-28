import type { PageQuery } from '@cms4vr/contracts'
import { ApiError } from './api-error'

/** Đổi ?page&pageSize&sort thành tham số Prisma; chỉ cho sắp theo cột được liệt kê */
export function listArgs<K extends string>(query: PageQuery, sortable: readonly K[], fallback = '-createdAt') {
  const sort = query.sort ?? fallback
  const field = sort.replace(/^-/, '') as K
  if (!sortable.includes(field)) {
    throw new ApiError('VALIDATION_FAILED', 'Không sắp xếp được theo trường này', [{ path: 'sort', message: field }])
  }
  return {
    skip: (query.page - 1) * query.pageSize,
    take: query.pageSize,
    orderBy: { [field]: sort.startsWith('-') ? 'desc' : 'asc' } as Record<K, 'asc' | 'desc'>,
  }
}
