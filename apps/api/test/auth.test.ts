import { SEED_IDS } from '@cms4vr/db/dist/seed'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { ADMIN_ORIGIN, bearer, closeTestContext, createTestContext, PASSWORD, type TestContext } from './helpers'

let ctx: TestContext

beforeAll(async () => {
  ctx = await createTestContext()
})
afterAll(() => closeTestContext(ctx))
beforeEach(async () => {
  await ctx.db.loginAttempt.deleteMany()
})

const login = (email: string, password = PASSWORD) => ctx.http().post('/api/v1/auth/login').send({ email, password })
const cookieOf = (response: { headers: Record<string, unknown> }) =>
  (response.headers['set-cookie'] as string[])[0]!.split(';')[0]!
const refresh = (cookie: string) => ctx.http().post('/api/v1/auth/refresh').set('Cookie', cookie)

describe('đăng nhập', () => {
  it('trả access token và đặt refresh token trong cookie httpOnly', async () => {
    const response = await login('  Client-A@example.com ').expect(200)
    expect(response.body.user).toMatchObject({ role: 'CLIENT', organization: { id: SEED_IDS.orgA } })
    expect(JSON.stringify(response.body)).not.toMatch(/passwordHash|refreshToken/)
    const cookie = (response.headers['set-cookie'] as unknown as string[])[0]!
    expect(cookie).toMatch(/cms4vr_rt_4000=.*Path=\/api\/v1\/auth.*HttpOnly.*SameSite=Lax/)
    await ctx.http().get('/api/v1/auth/me').set(bearer(response.body.accessToken)).expect(200)
  })

  it('sai mật khẩu và email không tồn tại trả cùng một thông báo', async () => {
    const wrong = await login('admin@example.com', 'sai-mat-khau').expect(401)
    const unknown = await login('nobody@example.com', 'sai-mat-khau').expect(401)
    expect(wrong.body).toEqual(unknown.body)
  })

  it('khóa sau 5 lần sai, kể cả khi sau đó nhập đúng', async () => {
    for (let i = 0; i < 5; i++) await login('admin@example.com', 'sai').expect(401)
    const blocked = await login('admin@example.com').expect(429)
    expect(blocked.body.error.code).toBe('RATE_LIMITED')
    await login('editor@example.com').expect(200)
  })

  it('từ chối đầu vào sai định dạng và origin lạ', async () => {
    const response = await login('khong-phai-email').expect(400)
    expect(response.body.error).toMatchObject({ code: 'VALIDATION_FAILED' })
    await login('admin@example.com').set('Origin', 'http://localhost:5000').expect(403)
    await login('admin@example.com').set('Origin', ADMIN_ORIGIN).expect(200)
  })

  it('CORS chỉ cho admin kèm cookie; đường public chỉ cho viewer', async () => {
    const admin = await ctx.http().options('/api/v1/auth/login').set('Origin', ADMIN_ORIGIN)
    expect(admin.headers['access-control-allow-origin']).toBe(ADMIN_ORIGIN)
    expect(admin.headers['access-control-allow-credentials']).toBe('true')
    const viewer = await ctx.http().options('/api/v1/users').set('Origin', 'http://localhost:5000')
    expect(viewer.headers['access-control-allow-origin']).toBeUndefined()
    const publicRoute = await ctx.http().options('/api/v1/public/events').set('Origin', 'http://localhost:5000')
    expect(publicRoute.headers['access-control-allow-origin']).toBe('http://localhost:5000')
    expect(publicRoute.headers['access-control-allow-credentials']).toBeUndefined()
  })
})

describe('refresh token', () => {
  it('xoay vòng; dùng lại token cũ thì thu hồi cả chuỗi', async () => {
    const first = cookieOf(await login('admin@example.com').expect(200))
    const second = cookieOf(await refresh(first).expect(200))
    expect(second).not.toBe(first)
    await refresh(first).expect(401)
    await refresh(second).expect(401)
  })

  it('đăng xuất thu hồi token', async () => {
    const cookie = cookieOf(await login('admin@example.com').expect(200))
    await ctx.http().post('/api/v1/auth/logout').set('Cookie', cookie).expect(204)
    await refresh(cookie).expect(401)
  })

  it('không có cookie hoặc token giả thì 401', async () => {
    await ctx.http().post('/api/v1/auth/refresh').expect(401)
    await refresh('cms4vr_rt_4000=gia-mao').expect(401)
  })

  it('token hết hạn bị từ chối', async () => {
    const cookie = cookieOf(await login('admin@example.com').expect(200))
    await ctx.db.refreshToken.updateMany({ data: { expiresAt: new Date(0) } })
    await refresh(cookie).expect(401)
  })
})

describe('khóa tài khoản và tổ chức', () => {
  it('có hiệu lực ngay với access token đã cấp', async () => {
    const response = await login('client-b@example.com').expect(200)
    const me = () => ctx.http().get('/api/v1/auth/me').set(bearer(response.body.accessToken))
    await me().expect(200)
    await ctx.db.organization.update({ where: { id: SEED_IDS.orgB }, data: { status: 'SUSPENDED' } })
    await me().expect(401)
    await refresh(cookieOf(response)).expect(401)
    await login('client-b@example.com').expect(401)
    await ctx.db.organization.update({ where: { id: SEED_IDS.orgB }, data: { status: 'ACTIVE' } })
  })

  it('token giả mạo bị từ chối', async () => {
    await ctx.http().get('/api/v1/auth/me').set(bearer('a.b.c')).expect(401)
    await ctx.http().get('/api/v1/auth/me').expect(401)
  })
})
