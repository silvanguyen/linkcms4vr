import { can, type Permission, type Role } from '@cms4vr/contracts'
import {
  BarChart3, Building2, FolderOpen, Image, Inbox, LayoutDashboard, ListTree, MapPin, Palette, Settings, Upload, Users,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  href: string
  label: string
  icon: LucideIcon
  permission?: Permission
  /** Client làm việc này ngay trong project nên không cần mục riêng */
  staffOnly?: boolean
  /** Module sẽ hiện thực trang */
  module?: string
}

export const NAV: NavItem[] = [
  { href: '/', label: 'Tổng quan', icon: LayoutDashboard },
  { href: '/projects', label: 'Dự án', icon: FolderOpen, permission: 'projects.view', module: 'M05' },
  { href: '/media', label: 'Media', icon: Image, permission: 'media.use', module: 'M02' },
  { href: '/menus', label: 'Menu và danh mục', icon: ListTree, permission: 'menus.view', module: 'M06' },
  { href: '/hotspots', label: 'Hotspot', icon: MapPin, permission: 'projects.edit', staffOnly: true, module: 'M07' },
  { href: '/skins', label: 'Skin', icon: Palette, permission: 'skins.code', module: 'M08' },
  { href: '/publish', label: 'Xuất bản', icon: Upload, permission: 'projects.publish', staffOnly: true, module: 'M09' },
  { href: '/leads', label: 'Khách hàng tiềm năng', icon: Inbox, permission: 'leads.manage', module: 'M10' },
  { href: '/analytics', label: 'Thống kê', icon: BarChart3, permission: 'analytics.view', module: 'M11' },
  { href: '/organizations', label: 'Tổ chức', icon: Building2, permission: 'organizations.manage' },
  { href: '/users', label: 'Người dùng', icon: Users, permission: 'users.manage' },
  { href: '/settings', label: 'Cài đặt', icon: Settings, permission: 'system.settings', module: 'M12' },
]

export const canSee = (role: Role, item: NavItem) =>
  (!item.permission || can(role, item.permission)) && !(item.staffOnly && role === 'CLIENT')

export const navFor = (role: Role) => NAV.filter((item) => canSee(role, item))

export const navItemOf = (pathname: string) =>
  NAV.find((item) => (item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(`${item.href}/`)))

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  EDITOR: 'Editor',
  CLIENT: 'Client',
}
