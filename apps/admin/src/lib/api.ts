import type {
  AcceptInviteRequest,
  AuthResponse,
  CreateOrganizationRequest,
  InviteResponse,
  InviteUserRequest,
  LoginRequest,
  Organization,
  Page,
  UpdateOrganizationRequest,
  UpdateUserRequest,
  User,
} from '@cms4vr/contracts'

const BASE = `${process.env.NEXT_PUBLIC_API_URL}/api/v1`

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: { path: string; message: string }[] = [],
  ) {
    super(message)
  }
}

/** Access token chỉ giữ trong bộ nhớ; refresh token nằm trong cookie httpOnly */
let accessToken: string | null = null
let refreshing: Promise<AuthResponse | null> | null = null
let onSessionLost = () => {}

export const setSessionLostHandler = (handler: () => void) => {
  onSessionLost = handler
}

async function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(BASE + path, {
      method,
      credentials: 'include',
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiRequestError(0, 'NETWORK', 'Không kết nối được máy chủ')
  }
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const error = data?.error
    throw new ApiRequestError(response.status, error?.code ?? 'INTERNAL', error?.message ?? 'Lỗi hệ thống', error?.details)
  }
  return data as T
}

const keep = (auth: AuthResponse) => {
  accessToken = auth.accessToken
  return auth
}

/** Mỗi refresh token dùng một lần nên chỉ một nơi được xoay tại một thời điểm, kể cả giữa các tab */
export function refreshSession(): Promise<AuthResponse | null> {
  const run = async () => {
    try {
      return keep(await send<AuthResponse>('POST', '/auth/refresh'))
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) {
        accessToken = null
        return null
      }
      throw error
    }
  }
  refreshing ??= (navigator.locks ? navigator.locks.request('cms4vr-refresh', run) : run()).finally(() => {
    refreshing = null
  }) as Promise<AuthResponse | null>
  return refreshing
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  try {
    return await send<T>(method, path, body)
  } catch (error) {
    if (!(error instanceof ApiRequestError) || error.status !== 401) throw error
    if (!(await refreshSession())) {
      onSessionLost()
      throw error
    }
    return send<T>(method, path, body)
  }
}

type Query = Record<string, string | number | undefined>
const qs = (query: Query = {}) => {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== '') params.set(key, String(value))
  const text = params.toString()
  return text ? `?${text}` : ''
}

export const api = {
  auth: {
    login: async (body: LoginRequest) => keep(await send<AuthResponse>('POST', '/auth/login', body)),
    acceptInvite: async (body: AcceptInviteRequest) =>
      keep(await send<AuthResponse>('POST', '/auth/accept-invite', body)),
    logout: async () => {
      await send<void>('POST', '/auth/logout')
      accessToken = null
    },
  },
  organizations: {
    list: (query?: Query) => request<Page<Organization>>('GET', `/organizations${qs(query)}`),
    create: (body: CreateOrganizationRequest) => request<Organization>('POST', '/organizations', body),
    update: (id: string, body: UpdateOrganizationRequest) =>
      request<Organization>('PATCH', `/organizations/${id}`, body),
    remove: (id: string) => request<void>('DELETE', `/organizations/${id}`),
  },
  users: {
    list: (query?: Query) => request<Page<User>>('GET', `/users${qs(query)}`),
    invite: (body: InviteUserRequest) => request<InviteResponse>('POST', '/users/invite', body),
    update: (id: string, body: UpdateUserRequest) => request<User>('PATCH', `/users/${id}`, body),
    remove: (id: string) => request<void>('DELETE', `/users/${id}`),
  },
}
