import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { NAV } from '@/lib/nav'

export function ModulePlaceholder({ href }: { href: string }) {
  const item = NAV.find((i) => i.href === href)!
  return (
    <>
      <PageHeader title={item.label} />
      <Card>
        <CardContent className="text-muted-foreground flex flex-col items-center gap-3 py-16">
          <item.icon className="size-8" />
          <p>Chức năng này đang được xây dựng.</p>
        </CardContent>
      </Card>
    </>
  )
}
