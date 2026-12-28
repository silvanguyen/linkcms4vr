import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

export function findRootDir(from = __dirname): string {
  let dir = resolve(from)
  while (!existsSync(join(dir, 'pnpm-workspace.yaml'))) {
    const parent = dirname(dir)
    if (parent === dir) return process.cwd()
    dir = parent
  }
  return dir
}

/** Nạp .env ở thư mục gốc; biến đã có trong môi trường được ưu tiên */
export function loadRootEnv(): void {
  const file = join(findRootDir(), '.env')
  if (existsSync(file)) process.loadEnvFile(file)
}
