// Next đọc cổng từ tham số, còn cổng của dự án nằm trong .env ở thư mục gốc (mỗi worktree một cổng)
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const envFile = fileURLToPath(new URL('../../../.env', import.meta.url))
if (existsSync(envFile)) process.loadEnvFile(envFile)

const next = createRequire(import.meta.url).resolve('next/dist/bin/next')
const args = [next, process.argv[2] ?? 'dev', '--port', process.env.ADMIN_PORT || '3000']
spawn(process.execPath, args, { stdio: 'inherit' }).on('exit', (code) => process.exit(code ?? 0))
