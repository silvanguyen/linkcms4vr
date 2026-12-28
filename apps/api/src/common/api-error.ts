import { ERROR_STATUS, type ErrorCode } from '@cms4vr/contracts'

export class ApiError extends Error {
  readonly status: number

  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: { path: string; message: string }[],
  ) {
    super(message)
    this.status = ERROR_STATUS[code]
  }
}
