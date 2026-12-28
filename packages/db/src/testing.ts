import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { loadRootEnv } from './env'
import type { PrismaClient } from './generated/prisma/client'

/** Database test riêng cho mỗi package: <tên database>_test_<suffix> */
export function testDatabaseUrl(suffix: string): string {
  loadRootEnv()
  const base = process.env.DATABASE_URL
  if (!base) throw new Error('Thiếu DATABASE_URL (copy .env.example thành .env và chạy docker compose up -d)')
  const url = new URL(base)
  url.pathname = `${url.pathname}_test_${suffix}`
  return url.toString()
}

export function prepareTestDatabase(suffix: string): string {
  const url = testDatabaseUrl(suffix)
  execFileSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], {
    cwd: join(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  })
  return url
}

export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`
  const list = tables.map((t) => `"${t.tablename}"`).join(', ')
  await prisma.$executeRawUnsafe(`TRUNCATE ${list} RESTART IDENTITY CASCADE`)
}
