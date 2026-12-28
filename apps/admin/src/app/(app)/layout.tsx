'use client'

import { useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { AppShell } from '@/components/app-shell'
import { useSession } from '@/lib/session'

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  const { state } = useSession()
  const router = useRouter()

  useEffect(() => {
    if (state.status === 'anonymous') router.replace('/login')
  }, [state.status, router])

  if (state.status !== 'ready') return <p className="text-muted-foreground p-8">Đang tải…</p>
  return <AppShell>{children}</AppShell>
}
