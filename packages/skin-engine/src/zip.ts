import type { SkinFiles } from '@cms4vr/contracts'
import { unzipSync, zipSync } from 'fflate'
import { decodeSkinFile, encodeSkinFile, LIMITS } from './files'
import { fail, SkinError } from './issues'

const JUNK = /(^|\/)(__MACOSX\/|\.DS_Store$|Thumbs\.db$)/

/**
 * Đọc gói ZIP hoàn toàn trong bộ nhớ, không ghi ra đĩa. Đường dẫn lạ làm hỏng cả gói thay vì bị bỏ qua, và kích thước khai
 * báo được kiểm trước khi giải nén.
 */
export function readSkinZip(zip: Uint8Array): SkinFiles {
  if (zip.byteLength > LIMITS.totalBytes) fail('', `File ZIP lớn hơn ${LIMITS.totalBytes / 1024 / 1024} MB`)
  const declared = new Map<string, number>()
  let total = 0
  let entries: Record<string, Uint8Array>
  try {
    entries = unzipSync(zip, {
      filter: ({ name, originalSize }) => {
        assertSafeEntry(name)
        if (name.endsWith('/') || JUNK.test(name)) return false
        if (declared.has(name)) fail(name, 'File bị trùng trong ZIP')
        declared.set(name, originalSize)
        total += originalSize
        if (declared.size > LIMITS.files) fail('', `Gói có hơn ${LIMITS.files} file`)
        if (originalSize > LIMITS.fileBytes) fail(name, `File lớn hơn ${LIMITS.fileBytes / 1024 / 1024} MB`)
        if (total > LIMITS.totalBytes) fail('', `Gói lớn hơn ${LIMITS.totalBytes / 1024 / 1024} MB sau khi giải nén`)
        return true
      },
    })
  } catch (error) {
    if (error instanceof SkinError) throw error
    return fail('', 'File ZIP bị hỏng hoặc dùng kiểu nén không hỗ trợ')
  }

  const names = Object.keys(entries)
  // Nén cả thư mục <slug>/ là cách thường gặp
  const top = names[0]?.split('/')[0]
  const nested = top !== undefined && top !== 'assets' && names.every((n) => n.startsWith(`${top}/`))
  const prefix = nested ? top.length + 1 : 0
  return Object.fromEntries(names.map((name) => {
    const path = name.slice(prefix)
    return [path, encodeSkinFile(path, entries[name]!)]
  }))
}

function assertSafeEntry(name: string): void {
  if (/^[/\\]|^[a-z]:|\\|\0/i.test(name) || name.split('/').some((part) => part === '..' || part === '.')) {
    fail(name, 'Đường dẫn trong ZIP không an toàn')
  }
}

/** Mọi file nằm trong thư mục <slug>/, chép thẳng vào skins/ được */
export function writeSkinZip(slug: string, files: SkinFiles): Uint8Array {
  const entries = Object.keys(files).sort().map((path) => [`${slug}/${path}`, decodeSkinFile(files[path]!)] as const)
  return zipSync(Object.fromEntries(entries), { mtime: new Date(2000, 0, 1) })
}
