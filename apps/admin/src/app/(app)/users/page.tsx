'use client'

import { canManageUser, Role, type InviteResponse, type User, type UserStatus } from '@cms4vr/contracts'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link2, Pencil, Trash2, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DataTable } from '@/components/data-table'
import { FormDialog } from '@/components/form-dialog'
import { TextField } from '@/components/form-field'
import { PageHeader } from '@/components/page-header'
import { SelectField } from '@/components/select-field'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { ROLE_LABELS } from '@/lib/nav'
import { useUser } from '@/lib/session'

const STATUS: Record<UserStatus, { label: string; variant: 'secondary' | 'outline' | 'destructive' }> = {
  INVITED: { label: 'Đã mời', variant: 'outline' },
  ACTIVE: { label: 'Hoạt động', variant: 'secondary' },
  DISABLED: { label: 'Đã khóa', variant: 'destructive' },
}

function InviteDialog({ onClose, onInvited }: { onClose: () => void; onInvited: (r: InviteResponse) => void }) {
  const me = useUser()
  const roles = Role.options.filter((r) => canManageUser(me.role, r))
  const [role, setRole] = useState<Role>('CLIENT')
  const organizations = useQuery({
    queryKey: ['organizations', 'options'],
    queryFn: () => api.organizations.list({ pageSize: 100, sort: 'name' }),
  })

  return (
    <FormDialog
      title="Mời người dùng"
      description="Người được mời mở link để tự đặt mật khẩu."
      submitLabel="Tạo link mời"
      onClose={onClose}
      onSubmit={async (data) => {
        const invite = await api.users.invite({
          email: String(data.get('email')),
          name: String(data.get('name')),
          role,
          organizationId: role === 'CLIENT' ? String(data.get('organizationId')) || undefined : undefined,
        })
        onInvited(invite)
      }}
    >
      {(errors) => (
        <>
          <TextField label="Email" name="email" type="email" error={errors.email} />
          <TextField label="Họ tên" name="name" error={errors.name} />
          <SelectField
            label="Vai trò"
            value={role}
            onValueChange={(v) => setRole(v as Role)}
            options={roles.map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
          />
          {role === 'CLIENT' && (
            <SelectField
              label="Tổ chức"
              name="organizationId"
              placeholder="Chọn tổ chức"
              options={(organizations.data?.items ?? []).map((o) => ({ value: o.id, label: o.name }))}
              error={errors.organizationId}
            />
          )}
        </>
      )}
    </FormDialog>
  )
}

function InviteLinkDialog({ invite, onClose }: { invite: InviteResponse; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Link mời cho {invite.user.email}</DialogTitle>
          <DialogDescription>
            Dùng một lần, hết hạn ngày {new Date(invite.expiresAt).toLocaleDateString('vi')}. Link chỉ hiện ở đây.
          </DialogDescription>
        </DialogHeader>
        <Input readOnly value={invite.inviteUrl} aria-label="Link mời" onFocus={(e) => e.target.select()} />
        <Button
          onClick={() =>
            navigator.clipboard.writeText(invite.inviteUrl).then(
              () => toast.success('Đã sao chép'),
              () => toast.error('Không sao chép được, hãy chọn và sao chép tay'),
            )
          }
        >
          Sao chép link
        </Button>
      </DialogContent>
    </Dialog>
  )
}

export default function UsersPage() {
  const me = useUser()
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const [role, setRole] = useState('all')
  const [inviting, setInviting] = useState(false)
  const [invite, setInvite] = useState<InviteResponse | null>(null)
  const [editing, setEditing] = useState<User | null>(null)
  const [removing, setRemoving] = useState<User | null>(null)
  const queries = useQueryClient()
  const list = useQuery({
    queryKey: ['users', page, q, role],
    queryFn: () => api.users.list({ page, q, role: role === 'all' ? undefined : role }),
    placeholderData: keepPreviousData,
  })
  const reload = () => queries.invalidateQueries({ queryKey: ['users'] })
  const showInvite = (result: InviteResponse) => {
    setInviting(false)
    setInvite(result)
    void reload()
  }
  const self = editing?.id === me.id

  return (
    <>
      <PageHeader
        title="Người dùng"
        actions={
          <Button onClick={() => setInviting(true)}>
            <UserPlus /> Mời người dùng
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Input
          className="max-w-xs"
          placeholder="Tìm theo tên hoặc email…"
          aria-label="Tìm người dùng"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(1)
          }}
        />
        <div className="w-44">
          <SelectField
            label="Lọc theo vai trò"
            value={role}
            onValueChange={(v) => {
              setRole(v)
              setPage(1)
            }}
            options={[{ value: 'all', label: 'Tất cả' }, ...Role.options.map((r) => ({ value: r, label: ROLE_LABELS[r] }))]}
          />
        </div>
      </div>
      <DataTable
        data={list.data}
        error={list.error}
        page={page}
        onPageChange={setPage}
        columns={[
          {
            header: 'Người dùng',
            cell: (u) => (
              <>
                <p className="font-medium">{u.name}</p>
                <p className="text-muted-foreground text-xs">{u.email}</p>
              </>
            ),
          },
          { header: 'Vai trò', cell: (u) => ROLE_LABELS[u.role] },
          { header: 'Tổ chức', cell: (u) => u.organizationName ?? '-' },
          { header: 'Trạng thái', cell: (u) => <Badge variant={STATUS[u.status].variant}>{STATUS[u.status].label}</Badge> },
          {
            header: 'Đăng nhập gần nhất',
            cell: (u) => (u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('vi') : '-'),
          },
          {
            header: '',
            className: 'text-right whitespace-nowrap',
            cell: (u) => {
              const mine = u.id === me.id
              if (!mine && !canManageUser(me.role, u.role)) return null
              return (
                <>
                  {u.status === 'INVITED' && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Cấp lại link mời cho ${u.email}`}
                      title="Cấp lại link mời"
                      onClick={() =>
                        api.users
                          .invite({ email: u.email, name: u.name, role: u.role, organizationId: u.organizationId ?? undefined })
                          .then(showInvite, (e: Error) => toast.error(e.message))
                      }
                    >
                      <Link2 />
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" aria-label={`Sửa ${u.email}`} onClick={() => setEditing(u)}>
                    <Pencil />
                  </Button>
                  {!mine && (
                    <Button variant="ghost" size="icon" aria-label={`Xóa ${u.email}`} onClick={() => setRemoving(u)}>
                      <Trash2 />
                    </Button>
                  )}
                </>
              )
            },
          },
        ]}
      />

      {inviting && <InviteDialog onClose={() => setInviting(false)} onInvited={showInvite} />}
      {invite && <InviteLinkDialog invite={invite} onClose={() => setInvite(null)} />}

      {editing && (
        <FormDialog
          title={`Sửa ${editing.email}`}
          onClose={() => setEditing(null)}
          onSubmit={async (data) => {
            const value = (name: string) => (data.get(name) ? String(data.get(name)) : undefined)
            await api.users.update(editing.id, {
              name: String(data.get('name')),
              role: self || editing.role === 'CLIENT' ? undefined : (value('role') as Role),
              status: self || editing.status === 'INVITED' ? undefined : (value('status') as 'ACTIVE' | 'DISABLED'),
              password: value('password'),
            })
            toast.success('Đã lưu')
            setEditing(null)
            await reload()
          }}
        >
          {(errors) => (
            <>
              <TextField label="Họ tên" name="name" defaultValue={editing.name} error={errors.name} />
              {!self && editing.role !== 'CLIENT' && (
                <SelectField
                  label="Vai trò"
                  name="role"
                  defaultValue={editing.role}
                  options={Role.options
                    .filter((r) => r !== 'CLIENT' && canManageUser(me.role, r))
                    .map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
                />
              )}
              {!self && editing.status !== 'INVITED' && (
                <SelectField
                  label="Trạng thái"
                  name="status"
                  defaultValue={editing.status}
                  options={[
                    { value: 'ACTIVE', label: 'Hoạt động' },
                    { value: 'DISABLED', label: 'Đã khóa' },
                  ]}
                />
              )}
              {editing.status !== 'INVITED' && (
                <TextField
                  label="Mật khẩu mới"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  hint="Bỏ trống để giữ nguyên. Đổi mật khẩu sẽ đăng xuất mọi thiết bị."
                  error={errors.password}
                />
              )}
            </>
          )}
        </FormDialog>
      )}

      {removing && (
        <ConfirmDialog
          title={`Xóa ${removing.email}?`}
          description="Tài khoản đã tạo tour thì không xóa được, hãy khóa tài khoản."
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await api.users.remove(removing.id)
            toast.success('Đã xóa')
            await reload()
          }}
        />
      )}
    </>
  )
}
