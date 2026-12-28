export interface SkinIssue {
  /** File trong gói, hoặc khóa tham số */
  path: string
  message: string
  line?: number
}

/** Gói skin hoặc giá trị tham số không dùng được. `issues` luôn có ít nhất một mục. */
export class SkinError extends Error {
  override name = 'SkinError'

  constructor(
    message: string,
    readonly issues: SkinIssue[],
  ) {
    super(message)
  }
}

export const fail = (path: string, message: string): never => {
  throw new SkinError(message, [{ path, message }])
}
