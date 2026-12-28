import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const SPIKE = dirname(dirname(fileURLToPath(import.meta.url)))
export const OUT = join(SPIKE, '.out')
// vendor/krpano chỉ có ở worktree chính (bị gitignore)
const common = execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: SPIKE, encoding: 'utf8' }).trim()
export const KRPANO = process.env.KRPANO_DIR ?? join(dirname(resolve(SPIKE, common)), 'vendor/krpano')
export const TOOLS = join(KRPANO, process.platform === 'win32' ? 'krpanotools.exe' : 'krpanotools')
if (!existsSync(TOOLS)) throw new Error(`Không thấy ${TOOLS}. Đặt biến KRPANO_DIR.`)
