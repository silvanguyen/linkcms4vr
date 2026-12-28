import type { SkinDetail, SkinFiles } from '@cms4vr/contracts'
import { SEED_IDS as ids } from '@cms4vr/db/dist/seed'
import { readSkinZip, starterSkin, writeSkinZip } from '@cms4vr/skin-engine'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { BuiltinSkinsService } from '../src/skin/builtin-skins.service'
import { bearer, closeTestContext, createTestContext, type TestContext } from './helpers'

let ctx: TestContext
beforeAll(async () => {
  ctx = await createTestContext()
})
afterAll(() => closeTestContext(ctx))

const as = async (who: string) => bearer(await ctx.token(`${who}@example.com`))
const API = '/api/v1/skins'
const BUILTIN = `${API}/${ids.skin}`
let serial = 0
const slug = () => `skin-${++serial}`

async function clone(body: object = {}): Promise<SkinDetail> {
  const response = await ctx.http().post(`${BUILTIN}/clone`).set(await as('admin')).send({ name: 'Bản sao', slug: slug(), ...body })
  expect(response.status, JSON.stringify(response.body)).toBe(201)
  return response.body as SkinDetail
}
const put = async (id: string, path: string, content: string | Buffer, who = 'admin') =>
  ctx.http().put(`${API}/${id}/files/${path}`).set(await as(who)).set('Content-Type', 'application/octet-stream').send(Buffer.from(content))
const read = async (id: string, path: string, query = '') => {
  const response = await ctx.http().get(`${API}/${id}/files/${path}${query}`).set(await as('admin')).buffer().parse((res, done) => {
    const chunks: Buffer[] = []
    res.on('data', (c: Buffer) => chunks.push(c))
    res.on('end', () => done(null, Buffer.concat(chunks)))
  })
  return { status: response.status, headers: response.headers, body: (response.body as Buffer).toString() }
}
const post = async (url: string, body: object = {}) => ctx.http().post(`${API}/${url}`).set(await as('admin')).send(body)

describe('phân quyền', () => {
  const codeRoutes = (id: string) => [
    ['post', API], ['post', `${API}/import`], ['patch', `${API}/${id}`], ['delete', `${API}/${id}`], ['post', `${API}/${id}/clone`],
    ['get', `${API}/${id}/export`], ['get', `${API}/${id}/files`], ['get', `${API}/${id}/files/skin.js`], ['put', `${API}/${id}/files/skin.js`],
    ['delete', `${API}/${id}/files/skin.js`], ['get', `${API}/${id}/versions`], ['post', `${API}/${id}/versions`], ['post', `${API}/${id}/versions/1/restore`],
  ] as const

  it.each(['editor', 'client-a', 'client-b'])('%s bị 403 ở mọi route đọc, sửa mã', async (who) => {
    const own = await clone({ organizationId: ids.orgA })
    for (const id of [ids.skin, own.id]) {
      for (const [method, url] of codeRoutes(id)) {
        const response = await ctx.http()[method](url).set(await as(who)).send(method === 'get' ? undefined : {})
        expect(response.status, `${method} ${url}`).toBe(403)
      }
    }
    expect((await read(own.id, 'skin.js')).status).toBe(200)
  })

  it('chưa đăng nhập bị 401', async () => {
    for (const [method, url] of [...codeRoutes(ids.skin), ['get', API], ['get', BUILTIN], ['get', `${BUILTIN}/params`], ['get', `${BUILTIN}/thumbnail`]] as const) {
      expect((await ctx.http()[method](url)).status, `${method} ${url}`).toBe(401)
    }
  })

  it('Client chỉ nhận tên, thumbnail, schema tham số', async () => {
    const client = await as('client-a')
    const list = await ctx.http().get(API).set(client).expect(200)
    for (const item of list.body.items) expect(Object.keys(item).sort()).toEqual(['id', 'name', 'slug', 'versionId'])
    const one = await ctx.http().get(BUILTIN).set(client).expect(200)
    expect(Object.keys(one.body).sort()).toEqual(['id', 'name', 'slug', 'versionId'])
    const params = await ctx.http().get(`${BUILTIN}/params`).set(client).expect(200)
    expect(Object.keys(params.body).sort()).toEqual(['params', 'skinId', 'versionId'])
    expect(params.body.params.map((p: { key: string }) => p.key)).toContain('accent')
    const thumbnail = await ctx.http().get(`${BUILTIN}/thumbnail`).set(client).expect(200)
    expect(thumbnail.headers['content-type']).toBe('image/jpeg')
    expect((thumbnail.body as Buffer).length).toBeGreaterThan(1000)
  })

  it('skin riêng của tổ chức A không lộ cho Client B', async () => {
    const skin = await clone({ organizationId: ids.orgA, name: 'Riêng của A' })
    const seen = async (who: string, query = '') => {
      const response = await ctx.http().get(`${API}?pageSize=100${query}`).set(await as(who)).expect(200)
      return (response.body.items as { id: string }[]).some((s) => s.id === skin.id)
    }
    expect(await seen('client-a')).toBe(true)
    expect(await seen('client-b')).toBe(false)
    expect(await seen('client-b', `&organizationId=${ids.orgA}`)).toBe(false)
    for (const path of ['', '/params', '/thumbnail']) {
      expect((await ctx.http().get(`${API}/${skin.id}${path}`).set(await as('client-a'))).status, path).toBe(200)
      expect((await ctx.http().get(`${API}/${skin.id}${path}`).set(await as('client-b'))).status, path).toBe(404)
    }
  })
})

describe('skin có sẵn', () => {
  it('được nạp từ skins/ và không tạo phiên bản thừa khi khởi động lại', async () => {
    const versions = () => ctx.db.skinVersion.count({ where: { skinId: ids.skin } })
    const before = await versions()
    await ctx.app.get(BuiltinSkinsService).onApplicationBootstrap()
    expect(await versions()).toBe(before)
    const detail = await ctx.http().get(BUILTIN).set(await as('admin')).expect(200)
    expect(detail.body).toMatchObject({ slug: 'minimal-clean', builtin: true, hasDraft: false, projectCount: 1 })
  })
  it('chỉ đọc, kể cả với Super Admin', async () => {
    expect((await put(ids.skin, 'skin.js', 'x', 'superadmin')).status).toBe(403)
    const root = await as('superadmin')
    await ctx.http().delete(`${BUILTIN}/files/skin.js`).set(root).expect(403)
    await ctx.http().patch(BUILTIN).set(root).send({ name: 'x' }).expect(403)
    await ctx.http().delete(BUILTIN).set(root).expect(403)
    await ctx.http().post(`${BUILTIN}/versions`).set(root).send({}).expect(403)
    await ctx.http().post(`${BUILTIN}/versions/1/restore`).set(root).send({}).expect(403)
  })
})

describe('sửa mã và phiên bản', () => {
  let skin: SkinDetail
  beforeEach(async () => {
    skin = await clone()
  })

  it('clone giữ nội dung, đổi slug và tên trong skin.json, không dính bản gốc', async () => {
    expect(skin).toMatchObject({ builtin: false, clonedFromId: ids.skin, currentVersion: 1, hasDraft: false })
    expect(JSON.parse((await read(skin.id, 'skin.json')).body)).toMatchObject({ slug: skin.slug, name: 'Bản sao' })
    await put(skin.id, 'skin.css', '/* sửa */')
    expect((await read(ids.skin, 'skin.css')).body).not.toContain('/* sửa */')
  })

  it('nháp → phát hành → khôi phục', async () => {
    const original = (await read(skin.id, 'skin.css')).body
    const saved = await put(skin.id, 'skin.css', '.a { color: red }')
    expect(saved.body).toMatchObject({ version: 2, status: 'DRAFT' })
    // Người dùng skin chưa thấy bản nháp
    expect((await ctx.http().get(`${API}/${skin.id}`).set(await as('admin'))).body).toMatchObject({ currentVersion: 1, hasDraft: true })
    expect((await read(skin.id, 'skin.css', '?version=1')).body).toBe(original)

    const released = await post(`${skin.id}/versions`, { note: 'Đổi màu' })
    expect(released.body).toMatchObject({ currentVersion: 2, hasDraft: false })
    await put(skin.id, 'skin.css', '.b {}')
    expect((await read(skin.id, 'skin.css', '?version=2')).body).toBe('.a { color: red }')

    expect((await post(`${skin.id}/versions/1/restore`)).status).toBe(409)
    const restored = await post(`${skin.id}/versions/1/restore`, { discardDraft: true })
    expect(restored.body).toMatchObject({ hasDraft: false })
    expect((await read(skin.id, 'skin.css')).body).toBe(original)
    const history = await ctx.http().get(`${API}/${skin.id}/versions`).set(await as('admin')).expect(200)
    expect(history.body.map((v: { status: string }) => v.status)).toEqual(['RELEASED', 'RELEASED', 'RELEASED'])
    expect(history.body[0]).toMatchObject({ current: true, note: 'Khôi phục từ phiên bản 1' })
    expect(JSON.stringify(history.body)).not.toContain('files')
  })

  it('bản nháp lỗi không phát hành được và báo đúng dòng', async () => {
    expect((await post(`${skin.id}/versions`)).status).toBe(400)
    await put(skin.id, 'skin.xml', '<krpano>\n<layer name="skin_root">\n<layer name="logo" />\n</layer></krpano>')
    const response = await post(`${skin.id}/versions`)
    expect(response.status).toBe(400)
    expect(response.body.error.details[0].path).toBe('skin.xml:3')
    expect((await ctx.http().get(`${API}/${skin.id}`).set(await as('admin'))).body.currentVersion).toBe(1)
  })

  it('không đổi được slug qua skin.json', async () => {
    const manifest = JSON.parse((await read(skin.id, 'skin.json')).body)
    await put(skin.id, 'skin.json', JSON.stringify({ ...manifest, slug: 'minimal-clean' }))
    expect((await post(`${skin.id}/versions`)).status).toBe(400)
  })

  it('nhiều file lưu cùng lúc không đè mất nhau', async () => {
    const paths = ['assets/a.css', 'assets/b.css', 'assets/c.css']
    const results = await Promise.all(paths.map((p) => put(skin.id, p, p)))
    expect(results.map((r) => r.status)).toEqual([200, 200, 200])
    for (const p of paths) expect((await read(skin.id, p)).body).toBe(p)
    expect(await ctx.db.skinVersion.count({ where: { skinId: skin.id, status: 'DRAFT' } })).toBe(1)
  })

  it('file nhị phân, file rỗng, xóa file; mã luôn trả về dạng tải xuống', async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 255])
    expect((await put(skin.id, 'assets/icons/a.png', png)).status).toBe(200)
    const files = (await ctx.db.skinVersion.findFirstOrThrow({ where: { skinId: skin.id, status: 'DRAFT' } })).files as SkinFiles
    expect(files['assets/icons/a.png']).toEqual({ base64: png.toString('base64') })
    expect((await put(skin.id, 'assets/empty.css', '')).status).toBe(200)
    const js = await read(skin.id, 'skin.js')
    expect(js.headers).toMatchObject({ 'content-type': 'application/octet-stream', 'content-disposition': 'attachment', 'x-content-type-options': 'nosniff' })
    const admin = await as('admin')
    await ctx.http().delete(`${API}/${skin.id}/files/assets/icons/a.png`).set(admin).expect(200)
    await ctx.http().delete(`${API}/${skin.id}/files/assets/icons/a.png`).set(admin).expect(404)
    expect((await read(skin.id, '__proto__')).status).toBe(404)
  })

  it('từ chối đường dẫn, loại file, kích thước, kiểu nội dung không hợp lệ', async () => {
    for (const path of ['..%2F..%2Fetc.js', 'assets/%2e%2e/a.js', 'index.html', 'assets/a.html', 'assets%5Ca.js']) {
      expect((await put(skin.id, path, 'x')).status, path).toBeGreaterThanOrEqual(400)
    }
    expect((await put(skin.id, 'assets/big.css', 'x'.repeat(2 * 1024 * 1024 + 1))).status).toBe(400)
    await ctx.http().put(`${API}/${skin.id}/files/skin.css`).set(await as('admin')).send({ content: 'x' }).expect(400)
    expect(await ctx.db.skinVersion.count({ where: { skinId: skin.id } })).toBe(1)
  })
})

describe('tạo, nhập, xuất, sửa, xóa', () => {
  const upload = async (zip: Uint8Array, fields: Record<string, string> = {}) =>
    ctx.http().post(`${API}/import`).set(await as('admin')).field(fields).attach('file', Buffer.from(zip), 'skin.zip')

  it('tạo mới từ khung trống; slug trùng bị chặn', async () => {
    const body = { name: 'Mới', slug: slug() }
    expect((await post('', body)).body).toMatchObject({ currentVersion: 1, clonedFromId: null })
    expect((await post('', body)).status).toBe(409)
    expect((await post('', { name: 'x', slug: 'Sai Slug' })).status).toBe(400)
    expect((await post('', { name: 'x', slug: slug(), organizationId: ids.project })).status).toBe(404)
  })

  it('xuất rồi nhập lại với slug khác', async () => {
    const exported = await ctx.http().get(`${BUILTIN}/export`).set(await as('admin')).buffer().parse((res, done) => {
      const chunks: Buffer[] = []
      res.on('data', (c: Buffer) => chunks.push(c))
      res.on('end', () => done(null, Buffer.concat(chunks)))
    }).expect(200)
    const zip = exported.body as Buffer
    expect(Object.keys(readSkinZip(zip))).toContain('skin.xml')
    expect((await upload(zip)).status).toBe(409)
    const imported = await upload(zip, { slug: slug(), name: 'Nhập lại', organizationId: ids.orgB })
    expect(imported.status).toBe(201)
    expect(imported.body).toMatchObject({ name: 'Nhập lại', organizationId: ids.orgB, builtin: false })
  })

  it('từ chối ZIP có đường dẫn thoát thư mục, quá lớn, thiếu file', async () => {
    const files = starterSkin({ slug: slug(), name: 'x' })
    const evil = await upload(writeSkinZip('../../x', files))
    expect(evil.status).toBe(400)
    expect(evil.body.error.message).toContain('không an toàn')
    expect((await upload(new Uint8Array(5 * 1024 * 1024 + 1))).status).toBe(413)
    expect((await upload(Buffer.from('không phải zip'))).status).toBe(400)
    await ctx.http().post(`${API}/import`).set(await as('admin')).field('name', 'x').expect(400)
  })

  it('lưu trữ, gán tổ chức, xóa; chặn khi đang dùng', async () => {
    const skin = await clone()
    const admin = await as('admin')
    const url = `${API}/${skin.id}`
    await ctx.db.project.update({ where: { id: ids.project }, data: { skinId: skin.id } })
    await ctx.http().delete(url).set(admin).expect(409)
    await ctx.http().patch(url).set(admin).send({ organizationId: ids.orgB }).expect(409)
    await ctx.http().patch(url).set(admin).send({ organizationId: ids.orgA }).expect(200)
    await ctx.http().patch(url).set(admin).send({ archived: true }).expect(200)
    const list = await ctx.http().get(`${API}?pageSize=100`).set(await as('client-a'))
    expect(list.body.items.map((s: { id: string }) => s.id)).not.toContain(skin.id)
    await ctx.http().get(`${url}/params`).set(await as('client-a')).expect(200)
    await ctx.db.project.update({ where: { id: ids.project }, data: { skinId: ids.skin } })
    await ctx.http().delete(url).set(admin).expect(204)
    await ctx.http().get(url).set(admin).expect(404)
  })
})
