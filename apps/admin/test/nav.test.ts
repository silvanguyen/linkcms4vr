import { describe, expect, it } from 'vitest'
import { navFor, navItemOf } from '../src/lib/nav'

const hrefs = (role: Parameters<typeof navFor>[0]) => navFor(role).map((i) => i.href)

describe('menu theo ma trận quyền', () => {
  it('Super Admin thấy mọi mục, Admin không thấy Cài đặt', () => {
    expect(hrefs('SUPER_ADMIN')).toContain('/settings')
    expect(hrefs('ADMIN')).toEqual(hrefs('SUPER_ADMIN').filter((h) => h !== '/settings'))
  })

  it('Editor không quản lý tổ chức, người dùng, skin', () => {
    for (const hidden of ['/organizations', '/users', '/skins', '/settings']) {
      expect(hrefs('EDITOR')).not.toContain(hidden)
    }
  })

  it('Client có giao diện gọn', () => {
    expect(hrefs('CLIENT')).toEqual(['/', '/projects', '/media', '/menus', '/leads', '/analytics'])
  })

  it('tìm đúng mục theo đường dẫn con', () => {
    expect(navItemOf('/users/abc')?.href).toBe('/users')
    expect(navItemOf('/')?.href).toBe('/')
    expect(navItemOf('/khong-co')).toBeUndefined()
  })
})
