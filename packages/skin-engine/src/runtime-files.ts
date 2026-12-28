import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ResolvedSkinFile } from './resolve'

/** Runtime cho trình duyệt (window.cms4vrStart), do `pnpm build` tạo. Trang tour nạp cả hai file. */
export const runtimeFiles = (): ResolvedSkinFile[] =>
  ['cms4vr.js', 'cms4vr.css'].map((name) => ({
    path: `runtime/${name}`,
    content: readFileSync(join(__dirname, '../dist/runtime', name), 'utf8'),
  }))
