'use client'

import type { Organization } from '@cms4vr/contracts'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2 } from 'lucide-react'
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
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'

const GB = 1024 ** 3
const gb = (bytes: number) => `${(bytes / GB).toLocaleString('vi', { maximumFractionDigits: 2 })} GB`

export default function OrganizationsPage() {
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  /** 'new' để tạo mới */
  const [editing, setEditing] = useState<Organization | 'new' | null>(null)
  const [removing, setRemoving] = useState<Organization | null>(null)
  const queries = useQueryClient()
  const list = useQuery({
    queryKey: ['organizations', page, q],
    queryFn: () => api.organizations.list({ page, q, sort: 'name' }),
    placeholderData: keepPreviousData,
  })
  const reload = () => queries.invalidateQueries({ queryKey: ['organizations'] })
  const current = editing === 'new' ? null : editing

  return (
    <>
      <PageHeader
        title="Tổ chức"
        actions={
          <Button onClick={() => setEditing('new')}>
            <Plus /> Thêm tổ chức
          </Button>
        }
      />
      <Input
        className="mb-4 max-w-xs"
        placeholder="Tìm theo tên…"
        aria-label="Tìm tổ chức"
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setPage(1)
        }}
      />
      <DataTable
        data={list.data}
        error={list.error}
        page={page}
        onPageChange={setPage}
        columns={[
          {
            header: 'Tên',
            cell: (o) => (
              <>
                <p className="font-medium">{o.name}</p>
                <p className="text-muted-foreground text-xs">{o.slug}</p>
              </>
            ),
          },
          {
            header: 'Trạng thái',
            cell: (o) => (
              <Badge variant={o.status === 'ACTIVE' ? 'secondary' : 'destructive'}>
                {o.status === 'ACTIVE' ? 'Hoạt động' : 'Tạm ngưng'}
              </Badge>
            ),
          },
          { header: 'Dung lượng', cell: (o) => `${gb(o.storageUsedBytes)} / ${gb(o.storageQuotaBytes)}` },
          { header: 'Số tour tối đa', cell: (o) => o.projectQuota },
          {
            header: '',
            className: 'text-right',
            cell: (o) => (
              <>
                <Button variant="ghost" size="icon" aria-label={`Sửa ${o.name}`} onClick={() => setEditing(o)}>
                  <Pencil />
                </Button>
                <Button variant="ghost" size="icon" aria-label={`Xóa ${o.name}`} onClick={() => setRemoving(o)}>
                  <Trash2 />
                </Button>
              </>
            ),
          },
        ]}
      />

      {editing && (
        <FormDialog
          title={current ? 'Sửa tổ chức' : 'Thêm tổ chức'}
          onClose={() => setEditing(null)}
          onSubmit={async (data) => {
            // Ô số để trống gửi NaN để API báo lỗi, không tự hiểu là 0
            const number = (name: string) => Number.parseFloat(String(data.get(name)))
            const body = {
              name: String(data.get('name')),
              slug: String(data.get('slug')),
              storageQuotaBytes: Math.round(number('storageQuotaGb') * GB),
              projectQuota: number('projectQuota'),
            }
            if (current) {
              const status = data.get('status') as Organization['status']
              await api.organizations.update(current.id, { ...body, status })
            } else await api.organizations.create(body)
            toast.success('Đã lưu')
            setEditing(null)
            await reload()
          }}
        >
          {(errors) => (
            <>
              <TextField label="Tên" name="name" defaultValue={current?.name} error={errors.name} />
              <TextField
                label="Mã định danh"
                name="slug"
                defaultValue={current?.slug}
                hint="Chữ thường, số và dấu gạch ngang"
                error={errors.slug}
              />
              <TextField
                label="Hạn mức dung lượng (GB)"
                name="storageQuotaGb"
                type="number"
                min={0}
                step="any"
                defaultValue={current ? current.storageQuotaBytes / GB : 5}
                error={errors.storageQuotaBytes}
              />
              <TextField
                label="Số tour tối đa"
                name="projectQuota"
                type="number"
                min={0}
                defaultValue={current?.projectQuota ?? 3}
                error={errors.projectQuota}
              />
              {current && (
                <SelectField
                  label="Trạng thái"
                  name="status"
                  defaultValue={current.status}
                  options={[
                    { value: 'ACTIVE', label: 'Hoạt động' },
                    { value: 'SUSPENDED', label: 'Tạm ngưng' },
                  ]}
                />
              )}
            </>
          )}
        </FormDialog>
      )}

      {removing && (
        <ConfirmDialog
          title={`Xóa tổ chức ${removing.name}?`}
          description="Chỉ xóa được tổ chức chưa có người dùng, tour hay media."
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await api.organizations.remove(removing.id)
            toast.success('Đã xóa')
            await reload()
          }}
        />
      )}
    </>
  )
}
