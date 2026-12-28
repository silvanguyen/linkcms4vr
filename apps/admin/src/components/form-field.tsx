import { useId, type ComponentProps } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function FieldError({ message }: { message?: string }) {
  return message ? <p className="text-destructive text-sm">{message}</p> : null
}

export function TextField({ label, error, hint, ...props }: ComponentProps<typeof Input> & {
  label: string
  error?: string
  hint?: string
}) {
  const id = useId()
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} aria-invalid={Boolean(error)} {...props} />
      {hint && !error && <p className="text-muted-foreground text-xs">{hint}</p>}
      <FieldError message={error} />
    </div>
  )
}
