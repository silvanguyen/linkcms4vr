import { ERROR_STATUS, type ApiErrorBody, type ErrorCode } from '@cms4vr/contracts'
import { Prisma, ScopeError } from '@cms4vr/db'
import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common'
import type { Response } from 'express'
import { ApiError } from './api-error'

const PRISMA_ERRORS: Record<string, [ErrorCode, string]> = {
  P2002: ['IN_USE', 'Giá trị này đã được dùng'],
  P2003: ['IN_USE', 'Bản ghi đang được dùng ở nơi khác'],
  P2025: ['NOT_FOUND', 'Không tìm thấy'],
}

@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('Error')

  catch(error: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>()
    const [status, body] = this.describe(error)
    response.status(status).json(body)
  }

  private describe(error: unknown): [number, ApiErrorBody] {
    if (error instanceof ApiError) {
      return [error.status, { error: { code: error.code, message: error.message, details: error.details } }]
    }
    if (error instanceof ScopeError) {
      const message = error.code === 'NOT_FOUND' ? 'Không tìm thấy' : 'Bạn không có quyền thực hiện thao tác này'
      return [ERROR_STATUS[error.code], { error: { code: error.code, message } }]
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      const known = PRISMA_ERRORS[error.code]
      if (known) return [ERROR_STATUS[known[0]], { error: { code: known[0], message: known[1] } }]
    }
    if (error instanceof HttpException) {
      const status = error.getStatus()
      const code =
        (Object.keys(ERROR_STATUS) as ErrorCode[]).find((c) => ERROR_STATUS[c] === status) ?? 'VALIDATION_FAILED'
      return [status, { error: { code, message: status === 404 ? 'Không tìm thấy' : 'Yêu cầu không hợp lệ' } }]
    }
    this.logger.error(error instanceof Error ? error.stack : String(error))
    return [500, { error: { code: 'INTERNAL', message: 'Lỗi hệ thống' } }]
  }
}
