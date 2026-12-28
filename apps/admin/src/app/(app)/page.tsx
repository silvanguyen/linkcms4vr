'use client'

import Link from 'next/link'
import { PageHeader } from '@/components/page-header'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { navFor } from '@/lib/nav'
import { useUser } from '@/lib/session'

export default function DashboardPage() {
  const user = useUser()
  return (
    <>
      <PageHeader title={`Xin chào, ${user.name}`} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {navFor(user.role).slice(1).map((item) => (
          <Link key={item.href} href={item.href}>
            <Card className="hover:bg-accent h-full">
              <CardHeader>
                <item.icon className="text-muted-foreground size-5" />
                <CardTitle>{item.label}</CardTitle>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </>
  )
}
