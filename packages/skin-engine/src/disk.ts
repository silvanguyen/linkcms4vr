import type { SkinFiles } from '@cms4vr/contracts'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { encodeSkinFile } from './files'

/** Đọc skins/<slug>/ thành gói skin */
export function readSkinDir(dir: string): SkinFiles {
  const paths = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && !/^(\.DS_Store|Thumbs\.db)$/.test(e.name))
    .map((e) => relative(dir, join(e.parentPath, e.name)).split(sep).join('/'))
    .sort()
  return Object.fromEntries(paths.map((path) => [path, encodeSkinFile(path, readFileSync(join(dir, path)))]))
}
