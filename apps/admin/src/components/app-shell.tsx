'use client'

import { LogOut, Menu, Moon, Sun } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTheme } from 'next-themes'
import { useState, type ReactNode } from 'react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { canSee, navFor, navItemOf, ROLE_LABELS } from '@/lib/nav'
import { useSession, useUser } from '@/lib/session'

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const user = useUser()
  const current = navItemOf(usePathname())
  return (
    <nav className="flex flex-col gap-1 p-3">
      <p className="px-3 py-2 text-lg font-semibold">CMS4VR</p>
      {navFor(user.role).map((item) => (
        <Link
          key={item.href}
          href={item.href}
          onClick={onNavigate}
          aria-current={current === item ? 'page' : undefined}
          className={cn(
            'hover:bg-accent flex items-center gap-3 rounded-md px-3 py-2 text-sm',
            current === item && 'bg-accent font-medium',
          )}
        >
          <item.icon className="size-4" />
          {item.label}
        </Link>
      ))}
    </nav>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const user = useUser()
  const { signOut } = useSession()
  const { resolvedTheme, setTheme } = useTheme()
  const [open, setOpen] = useState(false)
  const item = navItemOf(usePathname())

  return (
    <div className="flex min-h-screen">
      <aside className="bg-card hidden w-60 shrink-0 border-r md:block">
        <Sidebar />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-2 border-b px-4">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Mở menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-0">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <SheetDescription className="sr-only">Điều hướng</SheetDescription>
              <Sidebar onNavigate={() => setOpen(false)} />
            </SheetContent>
          </Sheet>
          <span className="text-muted-foreground truncate text-sm">{user.organization?.name}</span>
          <div className="ml-auto flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Đổi giao diện sáng tối"
              onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            >
              <Sun className="dark:hidden" />
              <Moon className="hidden dark:block" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">{user.name}</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>
                  <p>{user.email}</p>
                  <p className="text-muted-foreground text-xs font-normal">{ROLE_LABELS[user.role]}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void signOut()}>
                  <LogOut /> Đăng xuất
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="min-w-0 flex-1 p-4 md:p-8">
          {item && !canSee(user.role, item) ? (
            // Chỉ để giao diện gọn; API mới là nơi chặn quyền
            <p className="text-muted-foreground py-16 text-center">Bạn không có quyền xem trang này.</p>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  )
}
