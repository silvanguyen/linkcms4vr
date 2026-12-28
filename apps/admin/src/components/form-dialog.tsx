'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { ApiRequestError } from '@/lib/api'

export type FieldErrors = Record<string, string | undefined>

/** Trạng thái gửi form dùng chung: khóa nút, hiện lỗi theo trường từ API */
export function useSubmit(action: (data: FormData) => Promise<void>) {
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setPending(true)
    setErrors({})
    try {
      await action(new FormData(event.currentTarget))
    } catch (error) {
      if (error instanceof ApiRequestError && error.details.length) {
        setErrors(Object.fromEntries(error.details.map((d) => [d.path, d.message])))
      }
      toast.error((error as Error).message)
    } finally {
      setPending(false)
    }
  }

  return { pending, errors, onSubmit }
}

export function FormDialog({ title, description, submitLabel = 'Lưu', onClose, onSubmit, children }: {
  title: string
  description?: string
  submitLabel?: string
  onClose: () => void
  /** Ném lỗi để giữ dialog mở */
  onSubmit: (data: FormData) => Promise<void>
  children: (errors: FieldErrors) => ReactNode
}) {
  const form = useSubmit(onSubmit)
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className={description ? undefined : 'sr-only'}>{description ?? title}</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.onSubmit} className="grid gap-4" noValidate>
          {children(form.errors)}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={form.pending}>
              {form.pending ? 'Đang lưu…' : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
