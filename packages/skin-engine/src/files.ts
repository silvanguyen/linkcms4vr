import type { SkinFileContent, SkinFiles } from '@cms4vr/contracts'
import { fail } from './issues'

export const LIMITS = {
  files: 200,
  fileBytes: 2 * 1024 * 1024,
  totalBytes: 5 * 1024 * 1024,
  thumbnailBytes: 300 * 1024,
} as const

const TEXT = new Set(['xml', 'css', 'js', 'json', 'svg', 'md', 'txt'])
const BINARY = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'woff', 'woff2', 'mp3'])
const ROOT_FILE = /^(skin\.(json|xml|css|js)|thumbnail\.(jpg|jpeg|png|webp)|README\.md)$/
const ASSET = /^assets(\/[A-Za-z0-9_-][A-Za-z0-9_.-]*)+$/

const extension = (path: string) => path.slice(path.lastIndexOf('.') + 1).toLowerCase()

/** Danh sách đóng: ngoài các file gốc cố định, mọi thứ nằm trong assets/ và có đuôi được phép */
export function assertSkinPath(path: string): void {
  if (path.length > 200) fail(path.slice(0, 200), 'Đường dẫn quá dài')
  if (ROOT_FILE.test(path)) return
  if (!ASSET.test(path) || path.split('/').some((part) => part.endsWith('.'))) {
    fail(path, 'Đường dẫn không hợp lệ: file riêng phải nằm trong assets/, tên chỉ gồm chữ không dấu, số, "-", "_", "."')
  }
  if (!TEXT.has(extension(path)) && !BINARY.has(extension(path))) fail(path, 'Loại file không được phép')
}

export const isBinaryPath = (path: string): boolean => BINARY.has(extension(path))

export function encodeSkinFile(path: string, bytes: Uint8Array): SkinFileContent {
  assertSkinPath(path)
  if (bytes.byteLength > LIMITS.fileBytes) fail(path, `File lớn hơn ${LIMITS.fileBytes / 1024 / 1024} MB`)
  if (isBinaryPath(path)) return { base64: Buffer.from(bytes).toString('base64') }
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return fail(path, 'File phải là văn bản UTF-8')
  }
  if (text.includes('\0')) fail(path, 'File phải là văn bản UTF-8')
  return text
}

export const decodeSkinFile = (content: SkinFileContent): Uint8Array =>
  typeof content === 'string' ? Buffer.from(content, 'utf8') : Buffer.from(content.base64, 'base64')

export const skinFileSize = (content: SkinFileContent): number =>
  typeof content === 'string' ? Buffer.byteLength(content, 'utf8') : Buffer.byteLength(content.base64, 'base64')

/** Giới hạn của cả gói, áp dụng cả khi lưu nháp */
export function assertSkinLimits(files: SkinFiles): void {
  const paths = Object.keys(files)
  if (paths.length > LIMITS.files) fail('', `Gói có hơn ${LIMITS.files} file`)
  const seen = new Set<string>()
  let total = 0
  for (const path of paths) {
    assertSkinPath(path)
    if (seen.has(path.toLowerCase())) fail(path, 'Hai file chỉ khác nhau chữ hoa, chữ thường')
    seen.add(path.toLowerCase())
    const size = skinFileSize(files[path]!)
    if (size > LIMITS.fileBytes) fail(path, `File lớn hơn ${LIMITS.fileBytes / 1024 / 1024} MB`)
    total += size
  }
  if (total > LIMITS.totalBytes) fail('', `Gói lớn hơn ${LIMITS.totalBytes / 1024 / 1024} MB`)
}
