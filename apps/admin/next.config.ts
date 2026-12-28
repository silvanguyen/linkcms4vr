import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import type { NextConfig } from 'next'

const root = resolve(__dirname, '../..')
const envFile = resolve(root, '.env')
if (existsSync(envFile)) process.loadEnvFile(envFile)

const apiUrl = process.env.API_URL || `http://localhost:${process.env.API_PORT || 4000}`

const config: NextConfig = {
  // Được ghi vào bundle lúc build
  env: { NEXT_PUBLIC_API_URL: apiUrl },
  // Worktree nằm trong thư mục gốc nên phải chỉ rõ, nếu không Next lấy lockfile ở ngoài
  turbopack: { root },
  outputFileTracingRoot: root,
  transpilePackages: ['@cms4vr/contracts'],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
        ],
      },
    ]
  },
}

export default config
