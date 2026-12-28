import { createHash, randomBytes } from 'node:crypto'

/** Refresh token và link mời: chuỗi ngẫu nhiên 256 bit, database chỉ giữ bản băm */
export const newToken = (): string => randomBytes(32).toString('base64url')
export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex')
