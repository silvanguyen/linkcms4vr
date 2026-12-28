import { loadRootEnv } from '@cms4vr/db'
import { z } from 'zod'

const port = (fallback: number) => z.coerce.number().int().min(1).max(65535).default(fallback)
const optionalUrl = z.union([z.literal(''), z.url()]).optional()

const Env = z.object({
  NODE_ENV: z.string().default('development'),
  ADMIN_PORT: port(3000),
  API_PORT: port(4000),
  VIEWER_PORT: port(5000),
  ADMIN_URL: optionalUrl,
  API_URL: optionalUrl,
  VIEWER_URL: optionalUrl,
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET cần ít nhất 32 ký tự'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
})

export interface AppConfig {
  production: boolean
  apiPort: number
  adminUrl: string
  apiUrl: string
  viewerUrl: string
  databaseUrl: string
  jwtSecret: string
  trustProxy: number
}

export const APP_CONFIG = Symbol('APP_CONFIG')

export function loadConfig(source: NodeJS.ProcessEnv = process.env): AppConfig {
  if (source === process.env) loadRootEnv()
  const env = Env.parse(source)
  const production = env.NODE_ENV === 'production'
  if (production && env.JWT_SECRET.startsWith('dev-only')) {
    throw new Error('Hãy đặt JWT_SECRET riêng cho production')
  }
  const url = (value: string | undefined, fallbackPort: number) =>
    new URL(value || `http://localhost:${fallbackPort}`).origin
  return {
    production,
    apiPort: env.API_PORT,
    adminUrl: url(env.ADMIN_URL, env.ADMIN_PORT),
    apiUrl: url(env.API_URL, env.API_PORT),
    viewerUrl: url(env.VIEWER_URL, env.VIEWER_PORT),
    databaseUrl: env.DATABASE_URL,
    jwtSecret: env.JWT_SECRET,
    trustProxy: env.TRUST_PROXY,
  }
}
