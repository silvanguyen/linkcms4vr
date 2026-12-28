'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { AuthCard } from '@/components/auth-card'
import { useSubmit } from '@/components/form-dialog'
import { TextField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import { api, ApiRequestError } from '@/lib/api'
import { useSession } from '@/lib/session'

export default function AcceptInvitePage() {
  const { signIn } = useSession()
  const router = useRouter()
  const [token, setToken] = useState<string | null>(null)

  useEffect(() => {
    setToken(new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '')
  }, [])

  const form = useSubmit(async (data) => {
    const password = String(data.get('password'))
    if (password !== String(data.get('confirm'))) {
      throw new ApiRequestError(400, 'VALIDATION_FAILED', 'Mật khẩu nhập lại không khớp', [
        { path: 'confirm', message: 'Không khớp' },
      ])
    }
    const name = String(data.get('name')).trim()
    signIn(await api.auth.acceptInvite({ token: token!, password, name: name || undefined }))
    router.replace('/')
  })

  if (token === '') {
    return <AuthCard title="Link mời không hợp lệ" description="Hãy xin người quản trị gửi lại link mời." >{null}</AuthCard>
  }

  return (
    <AuthCard title="Kích hoạt tài khoản" description="Đặt mật khẩu để bắt đầu dùng CMS4VR.">
      <form onSubmit={form.onSubmit} method="post" className="grid gap-4" noValidate>
        <TextField label="Họ tên (bỏ trống để giữ tên đã đặt)" name="name" autoComplete="name" error={form.errors.name} />
        <TextField
          label="Mật khẩu"
          name="password"
          type="password"
          autoComplete="new-password"
          hint="Tối thiểu 10 ký tự"
          error={form.errors.password}
        />
        <TextField
          label="Nhập lại mật khẩu"
          name="confirm"
          type="password"
          autoComplete="new-password"
          error={form.errors.confirm}
        />
        <Button type="submit" disabled={form.pending || token === null}>
          Kích hoạt
        </Button>
      </form>
    </AuthCard>
  )
}
