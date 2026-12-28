'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { AuthCard } from '@/components/auth-card'
import { useSubmit } from '@/components/form-dialog'
import { TextField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'

export default function LoginPage() {
  const { state, signIn } = useSession()
  const router = useRouter()
  const form = useSubmit(async (data) => {
    signIn(await api.auth.login({ email: String(data.get('email')), password: String(data.get('password')) }))
  })

  useEffect(() => {
    if (state.status === 'ready') router.replace('/')
  }, [state.status, router])

  return (
    <AuthCard title="Đăng nhập CMS4VR">
      <form onSubmit={form.onSubmit} method="post" className="grid gap-4" noValidate>
        <TextField label="Email" name="email" type="email" autoComplete="username" required error={form.errors.email} />
        <TextField
          label="Mật khẩu"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          error={form.errors.password}
        />
        <Button type="submit" disabled={form.pending || state.status === 'loading'}>
          {form.pending ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </Button>
      </form>
    </AuthCard>
  )
}
