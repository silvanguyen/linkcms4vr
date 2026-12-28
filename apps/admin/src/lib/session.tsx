'use client'

import type { AuthResponse, Me } from '@cms4vr/contracts'
import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { api, refreshSession, setSessionLostHandler } from './api'

type State = { status: 'loading' } | { status: 'anonymous' } | { status: 'ready'; user: Me }

interface Session {
  state: State
  signIn(auth: AuthResponse): void
  signOut(): Promise<void>
}

const SessionContext = createContext<Session | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const queries = useQueryClient()

  const drop = useCallback(() => {
    queries.clear()
    setState({ status: 'anonymous' })
  }, [queries])

  const signIn = useCallback(
    (auth: AuthResponse) => {
      queries.clear()
      setState({ status: 'ready', user: auth.user })
    },
    [queries],
  )

  useEffect(() => {
    setSessionLostHandler(drop)
    // Trang nhận lời mời tự tạo phiên mới, không khôi phục phiên cũ
    if (window.location.pathname === '/accept-invite') {
      setState({ status: 'anonymous' })
      return
    }
    refreshSession()
      .then((auth) => (auth ? signIn(auth) : drop()))
      .catch((error: Error) => {
        toast.error(error.message)
        drop()
      })
  }, [drop, signIn])

  const signOut = useCallback(async () => {
    try {
      await api.auth.logout()
      drop()
    } catch (error) {
      toast.error((error as Error).message)
    }
  }, [drop])

  return <SessionContext.Provider value={{ state, signIn, signOut }}>{children}</SessionContext.Provider>
}

export function useSession(): Session {
  const session = useContext(SessionContext)
  if (!session) throw new Error('Thiếu SessionProvider')
  return session
}

/** Dùng trong khu vực đã đăng nhập */
export function useUser(): Me {
  const { state } = useSession()
  if (state.status !== 'ready') throw new Error('Chưa đăng nhập')
  return state.user
}
