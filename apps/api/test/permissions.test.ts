import { SEED_IDS as ids } from '@cms4vr/db/dist/seed'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { bearer, closeTestContext, createTestContext, type TestContext } from './helpers'

let ctx: TestContext

beforeAll(async () => {
  ctx = await createTestContext()
})
afterAll(() => closeTestContext(ctx))

const emails = {
  superAdmin: 'superadmin@example.com',
  admin: 'admin@example.com',
  editor: 'editor@example.com',
  clientA: 'client-a@example.com',
  clientB: 'client-b@example.com',
} as const
type Who = keyof typeof emails

const as = async (who: Who) => bearer(await ctx.token(emails[who]))

describe('trang quản lý tổ chức và người dùng', () => {
  const routes = [
    ['get', '/api/v1/organizations'],
    ['get', `/api/v1/organizations/${ids.orgA}`],
    ['post', '/api/v1/organizations'],
    ['patch', `/api/v1/organizations/${ids.orgA}`],
    ['delete', `/api/v1/organizations/${ids.orgA}`],
    ['get', '/api/v1/users'],
    ['get', `/api/v1/users/${ids.clientA}`],
    ['post', '/api/v1/users'],
    ['post', '/api/v1/users/invite'],
    ['patch', `/api/v1/users/${ids.clientA}`],
    ['delete', `/api/v1/users/${ids.clientA}`],
  ] as const

  it.each(['editor', 'clientA', 'clientB'] as const)('%s bị 403 ở mọi route', async (who) => {
    for (const [method, url] of routes) {
      const response = await ctx.http()[method](url).set(await as(who)).send({})
      expect(response.status, `${method} ${url}`).toBe(403)
    }
  })

  it('chưa đăng nhập bị 401 ở mọi route', async () => {
    for (const [method, url] of routes) {
      expect((await ctx.http()[method](url)).status, `${method} ${url}`).toBe(401)
    }
  })

  it.each(['superAdmin', 'admin'] as const)('%s xem được', async (who) => {
    const response = await ctx.http().get('/api/v1/users?pageSize=50').set(await as(who)).expect(200)
    expect(response.body.total).toBe(5)
    expect(JSON.stringify(response.body)).not.toContain('passwordHash')
  })

  it('Admin không quản lý được Admin và Super Admin', async () => {
    const admin = await as('admin')
    await ctx.http().patch(`/api/v1/users/${ids.superAdmin}`).set(admin).send({ name: 'x' }).expect(403)
    await ctx.http().delete(`/api/v1/users/${ids.superAdmin}`).set(admin).expect(403)
    await ctx.http().patch(`/api/v1/users/${ids.editor}`).set(admin).send({ role: 'ADMIN' }).expect(403)
    await ctx.http().post('/api/v1/users/invite').set(admin)
      .send({ email: 'a2@example.com', name: 'A', role: 'ADMIN' }).expect(403)
    await ctx.http().post('/api/v1/users/invite').set(await as('superAdmin'))
      .send({ email: 'a2@example.com', name: 'A', role: 'ADMIN' }).expect(201)
  })

  it('không tự khóa, đổi role hay xóa chính mình; không chuyển Client thành nhân viên', async () => {
    const root = await as('superAdmin')
    await ctx.http().patch(`/api/v1/users/${ids.superAdmin}`).set(root).send({ status: 'DISABLED' }).expect(403)
    await ctx.http().delete(`/api/v1/users/${ids.superAdmin}`).set(root).expect(403)
    await ctx.http().patch(`/api/v1/users/${ids.clientA}`).set(root).send({ role: 'ADMIN' }).expect(400)
  })

  it('tạo, sửa hạn mức, chặn trùng slug và chặn xóa tổ chức đang dùng', async () => {
    const admin = await as('admin')
    const body = { name: 'Mới', slug: 'moi', storageQuotaBytes: 1000, projectQuota: 1 }
    const created = await ctx.http().post('/api/v1/organizations').set(admin).send(body).expect(201)
    await ctx.http().post('/api/v1/organizations').set(admin).send(body).expect(409)
    const updated = await ctx.http().patch(`/api/v1/organizations/${created.body.id}`).set(admin)
      .send({ projectQuota: 7 }).expect(200)
    expect(updated.body).toMatchObject({ projectQuota: 7, storageQuotaBytes: 1000 })
    await ctx.http().delete(`/api/v1/organizations/${created.body.id}`).set(admin).expect(204)
    const inUse = await ctx.http().delete(`/api/v1/organizations/${ids.orgA}`).set(admin).expect(409)
    expect(inUse.body.error.code).toBe('IN_USE')
  })
})

describe('mời người dùng Client qua link', () => {
  const invite = { email: 'moi@example.com', name: 'Người mới', role: 'CLIENT', organizationId: ids.orgA }
  const tokenOf = (url: string) => new URL(url).hash.replace('#token=', '')
  const accept = (token: string) =>
    ctx.http().post('/api/v1/auth/accept-invite').send({ token, password: 'mat-khau-moi-123' })

  it('link dùng một lần, cấp lại thì link cũ hết hiệu lực', async () => {
    const admin = await as('admin')
    const first = await ctx.http().post('/api/v1/users/invite').set(admin).send(invite).expect(201)
    const second = await ctx.http().post('/api/v1/users/invite').set(admin).send(invite).expect(201)
    await accept(tokenOf(first.body.inviteUrl)).expect(400)
    const accepted = await accept(tokenOf(second.body.inviteUrl)).expect(200)
    expect(accepted.body.user).toMatchObject({ role: 'CLIENT', organization: { id: ids.orgA } })
    await accept(tokenOf(second.body.inviteUrl)).expect(400)
    await ctx.http().post('/api/v1/users/invite').set(admin).send(invite).expect(409)
  })

  it('link hết hạn bị từ chối', async () => {
    const response = await ctx.http().post('/api/v1/users/invite').set(await as('admin'))
      .send({ ...invite, email: 'tre@example.com' }).expect(201)
    await ctx.db.invite.updateMany({ data: { expiresAt: new Date(0) } })
    await accept(tokenOf(response.body.inviteUrl)).expect(400)
  })

  it('khóa tài khoản thu hồi phiên đăng nhập', async () => {
    const created = await ctx.http().post('/api/v1/users').set(await as('admin'))
      .send({ ...invite, email: 'khoa@example.com', password: 'mat-khau-moi-123' }).expect(201)
    const login = await ctx.http().post('/api/v1/auth/login')
      .send({ email: 'khoa@example.com', password: 'mat-khau-moi-123' }).expect(200)
    await ctx.http().patch(`/api/v1/users/${created.body.id}`).set(await as('admin'))
      .send({ status: 'DISABLED' }).expect(200)
    await ctx.http().get('/api/v1/auth/me').set(bearer(login.body.accessToken)).expect(401)
    expect(await ctx.db.refreshToken.count({ where: { userId: created.body.id, revokedAt: null } })).toBe(0)
  })
})

describe('guard theo project được gán', () => {
  const url = `/api/v1/test-projects/${ids.project}`

  it.each([
    ['superAdmin', 200, 201],
    ['admin', 200, 201],
    ['editor', 200, 201],
    ['clientA', 200, 201],
    ['clientB', 404, 404],
  ] as const)('%s: xem %i, sửa %i', async (who, view, edit) => {
    await ctx.http().get(url).set(await as(who)).expect(view)
    await ctx.http().post(url).set(await as(who)).expect(edit)
  })

  it('quyền VIEW chỉ xem, không sửa', async () => {
    await ctx.db.projectMember.updateMany({ where: { userId: ids.editor }, data: { access: 'VIEW' } })
    await ctx.http().get(url).set(await as('editor')).expect(200)
    await ctx.http().post(url).set(await as('editor')).expect(403)
  })

  it('Editor không được gán và id sai đều 404', async () => {
    await ctx.db.projectMember.deleteMany({ where: { userId: ids.editor } })
    await ctx.http().get(url).set(await as('editor')).expect(404)
    await ctx.http().get('/api/v1/test-projects/khong-phai-uuid').set(await as('admin')).expect(404)
  })
})
