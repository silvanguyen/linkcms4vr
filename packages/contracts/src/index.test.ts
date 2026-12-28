import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AssetUrl, can, canManageUser, CubeUrl, InviteUserRequest, MenuNode, SafeUrl, TourDocument } from './index'

describe('TourDocument', () => {
  it('nhận đúng ví dụ trong docs/examples', () => {
    const file = join(__dirname, '../../../docs/examples/tour-document.json')
    const result = TourDocument.safeParse(JSON.parse(readFileSync(file, 'utf8')))
    expect(result.error?.issues).toBeUndefined()
  })

  it('giới hạn menu 5 cấp', () => {
    const node = (depth: number): unknown => ({
      id: '3e000000-0000-4000-8000-000000000001',
      label: { vi: 'a', en: 'a' },
      action: null,
      children: depth > 1 ? [node(depth - 1)] : [],
    })
    expect(MenuNode.safeParse(node(5)).success).toBe(true)
    expect(MenuNode.safeParse(node(6)).success).toBe(false)
  })
})

describe('URL', () => {
  it('SafeUrl chỉ nhận giao thức an toàn', () => {
    expect(SafeUrl.safeParse('https://example.com').success).toBe(true)
    expect(SafeUrl.safeParse('tel:0900000000').success).toBe(true)
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', '//example.com', 'http:']) {
      expect(SafeUrl.safeParse(bad).success, bad).toBe(false)
    }
  })

  it('AssetUrl chỉ nhận đường dẫn tương đối, không có % $', () => {
    expect(AssetUrl.safeParse('media/a.jpg').success).toBe(true)
    for (const bad of ['/etc/x', '../a', 'https://x/a', 'a%20.jpg', '$a', 'a\\..\\b']) {
      expect(AssetUrl.safeParse(bad).success, bad).toBe(false)
    }
    expect(CubeUrl.safeParse('m/%s/l%l/%v/%h.jpg').success).toBe(true)
    expect(CubeUrl.safeParse('m/%x.jpg').success).toBe(false)
  })
})

describe('quyền', () => {
  it('chỉ Super Admin quản lý được tài khoản admin', () => {
    expect(canManageUser('SUPER_ADMIN', 'ADMIN')).toBe(true)
    expect(canManageUser('ADMIN', 'ADMIN')).toBe(false)
    expect(canManageUser('ADMIN', 'CLIENT')).toBe(true)
    expect(canManageUser('EDITOR', 'CLIENT')).toBe(false)
  })

  it('Client không có quyền về mã, XML và ZIP', () => {
    for (const p of ['skins.code', 'advancedXml', 'tour.exportZip', 'organizations.manage'] as const) {
      expect(can('CLIENT', p), p).toBe(false)
    }
  })

  it('Client phải có organization, nhân viên thì không', () => {
    const base = { email: 'a@b.co', name: 'A' }
    const org = '0f6c1e2a-0000-4000-8000-000000000001'
    expect(InviteUserRequest.safeParse({ ...base, role: 'CLIENT' }).success).toBe(false)
    expect(InviteUserRequest.safeParse({ ...base, role: 'CLIENT', organizationId: org }).success).toBe(true)
    expect(InviteUserRequest.safeParse({ ...base, role: 'EDITOR', organizationId: org }).success).toBe(false)
  })
})
