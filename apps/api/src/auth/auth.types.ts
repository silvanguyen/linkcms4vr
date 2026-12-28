import type { Me } from '@cms4vr/contracts'
import type { RequestScope } from '@cms4vr/db'
import type { Request } from 'express'

export interface AuthContext {
  scope: RequestScope
  user: Me
}

export type AuthRequest = Request & { auth?: AuthContext }
