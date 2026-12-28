import { PipeTransform } from '@nestjs/common'
import type { z } from 'zod'
import { ApiError } from './api-error'

/** Mọi đầu vào API đi qua schema trong packages/contracts; trường lạ bị bỏ */
export class ZodPipe<T extends z.ZodType> implements PipeTransform {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.output<T> {
    const result = this.schema.safeParse(value ?? {})
    if (result.success) return result.data
    throw new ApiError(
      'VALIDATION_FAILED',
      'Dữ liệu không hợp lệ',
      result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    )
  }
}
