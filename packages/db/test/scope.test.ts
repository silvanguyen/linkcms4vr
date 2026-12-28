import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createPrismaClient } from '../src/client'
import { createScopedDb, ScopeError, type ScopedDb } from '../src/scope'
import { seed, SEED_IDS as ids } from '../src/seed'
import { resetDatabase, testDatabaseUrl } from '../src/testing'

const db = createPrismaClient(testDatabaseUrl('db'))

const projectB = '00000000-0000-7000-8000-0000000000b1'
const mediaB = '00000000-0000-7000-8000-0000000000b2'
const sceneB = '00000000-0000-7000-8000-0000000000b3'
/** Project thứ hai của tổ chức A, không gán cho ai */
const projectA2 = '00000000-0000-7000-8000-0000000000a2'

let clientA: ScopedDb
let clientB: ScopedDb
let editor: ScopedDb
let admin: ScopedDb

const projectData = (id: string, organizationId: string, slug: string) => ({
  id, organizationId, slug,
  title: { vi: slug, en: slug },
  description: { vi: '', en: '' },
  skinId: ids.skin,
  createdById: ids.admin,
})
const sceneData = (organizationId: string, projectId: string, mediaId: string) => ({
  organizationId, projectId, mediaId, name: { vi: 'x', en: 'x' }, view: {},
})

beforeAll(async () => {
  await resetDatabase(db)
  await seed(db, 'password-for-tests')
  await db.project.create({ data: projectData(projectB, ids.orgB, 'b') })
  await db.project.create({ data: projectData(projectA2, ids.orgA, 'a2') })
  await db.media.create({
    data: {
      id: mediaB, organizationId: ids.orgB, type: 'PANORAMA', name: 'b', mimeType: 'image/jpeg',
      sizeBytes: 1n, storageKey: 'b/1.jpg',
    },
  })
  await db.scene.create({ data: { id: sceneB, ...sceneData(ids.orgB, projectB, mediaB) } })
  await db.projectMember.create({ data: { projectId: projectB, userId: ids.clientB, access: 'EDIT' } })

  clientA = createScopedDb(db, { userId: ids.clientA, role: 'CLIENT', organizationId: ids.orgA })
  clientB = createScopedDb(db, { userId: ids.clientB, role: 'CLIENT', organizationId: ids.orgB })
  editor = createScopedDb(db, { userId: ids.editor, role: 'EDITOR' })
  admin = createScopedDb(db, { userId: ids.admin, role: 'ADMIN' })
})

afterAll(() => db.$disconnect())

const idsOf = (rows: { id: string }[]) => rows.map((r) => r.id).sort()

describe('đọc', () => {
  it('Client chỉ thấy project được gán trong tổ chức mình', async () => {
    expect(idsOf(await clientA.project.findMany())).toEqual([ids.project])
    expect(idsOf(await clientB.project.findMany())).toEqual([projectB])
  })

  it('Client B không đọc được dữ liệu của A, kể cả theo id', async () => {
    expect(await clientB.project.findUnique({ where: { id: ids.project } })).toBeNull()
    expect(await clientB.scene.findFirst({ where: { id: ids.scenes[0] } })).toBeNull()
    expect(await clientB.media.count()).toBe(1)
    expect(await clientB.mediaUsage.count()).toBe(0)
    expect(idsOf(await clientB.organization.findMany())).toEqual([ids.orgB])
    expect(idsOf(await clientB.user.findMany())).toEqual([ids.clientB])
    expect(await clientB.projectMember.count({ where: { projectId: ids.project } })).toBe(0)
  })

  it('điều kiện OR của người gọi không vượt được bộ lọc', async () => {
    const rows = await clientB.project.findMany({ where: { OR: [{ id: ids.project }, { slug: { not: '' } }] } })
    expect(idsOf(rows)).toEqual([projectB])
  })

  it('Editor chỉ thấy project được gán và media của tổ chức đó', async () => {
    expect(idsOf(await editor.project.findMany())).toEqual([ids.project])
    expect(await editor.media.count()).toBe(2)
  })

  it('Admin thấy tất cả', async () => {
    expect(await admin.project.count()).toBe(3)
  })

  it('không include được từ bản ghi dùng chung sang dữ liệu của tổ chức khác', async () => {
    await expect(clientB.skin.findMany({ include: { projects: true } })).rejects.toThrow(ScopeError)
    await expect(clientB.skin.findMany({ select: { _count: true } })).rejects.toThrow(ScopeError)
    await expect(
      clientB.project.findMany({ include: { skin: { include: { projects: true } } } }),
    ).rejects.toThrow(ScopeError)
    await expect(clientB.project.findMany({ include: { skin: true, scenes: true } })).resolves.toHaveLength(1)
  })

  it('model nhạy cảm và SQL thô bị chặn', async () => {
    await expect(clientA.refreshToken.findMany()).rejects.toThrow(ScopeError)
    await expect(editor.invite.findMany()).rejects.toThrow(ScopeError)
    await expect(clientA.systemSetting.findMany()).rejects.toThrow(ScopeError)
    const raw = clientA as unknown as { $queryRawUnsafe(sql: string): Promise<unknown> }
    await expect((async () => raw.$queryRawUnsafe('SELECT 1'))()).rejects.toThrow()
  })

  it('Client thiếu organization thì không đọc được gì', async () => {
    const broken = createScopedDb(db, { userId: ids.clientA, role: 'CLIENT' })
    await expect(broken.project.findMany()).rejects.toThrow(ScopeError)
  })
})

describe('ghi', () => {
  it('Client B không sửa hay xóa được dữ liệu của A', async () => {
    await expect(clientB.project.update({ where: { id: ids.project }, data: { slug: 'x' } })).rejects.toThrow()
    await expect(clientB.scene.delete({ where: { id: ids.scenes[0] } })).rejects.toThrow()
    expect((await clientB.media.updateMany({ where: { id: ids.media[0] }, data: { name: 'x' } })).count).toBe(0)
    expect((await clientB.scene.deleteMany()).count).toBe(1)
    expect(await db.scene.count({ where: { projectId: ids.project } })).toBe(2)
    await db.scene.create({ data: { id: sceneB, ...sceneData(ids.orgB, projectB, mediaB) } })
  })

  it('không tạo được bản ghi trỏ sang tổ chức khác', async () => {
    const attempts = [
      sceneData(ids.orgA, ids.project, ids.media[0]), // mạo organizationId
      sceneData(ids.orgB, ids.project, mediaB), // project của A
      sceneData(ids.orgB, projectB, ids.media[0]), // media của A
    ]
    for (const data of attempts) await expect(clientB.scene.create({ data })).rejects.toThrow(ScopeError)
    await expect(
      clientB.scene.update({ where: { id: sceneB }, data: { projectId: ids.project } }),
    ).rejects.toThrow(ScopeError)
    await expect(
      clientB.scene.update({ where: { id: sceneB }, data: { organizationId: ids.orgA } }),
    ).rejects.toThrow(ScopeError)
  })

  it('cấm ghi lồng nhau và advancedXml', async () => {
    await expect(
      clientA.project.update({ where: { id: ids.project }, data: { members: { deleteMany: {} } } }),
    ).rejects.toThrow(ScopeError)
    await expect(
      clientA.project.update({ where: { id: ids.project }, data: { advancedXml: '<action/>' } }),
    ).rejects.toThrow(ScopeError)
  })

  it('không mạo được người tạo (để xóa project của người khác)', async () => {
    await expect(
      clientA.project.update({ where: { id: ids.project }, data: { createdById: ids.clientA } }),
    ).rejects.toThrow(ScopeError)
    await expect(
      clientA.media.create({
        data: {
          organizationId: ids.orgA, type: 'IMAGE', name: 'm', mimeType: 'image/png', sizeBytes: 1n,
          storageKey: 'a/forged.png', createdById: ids.admin,
        },
      }),
    ).rejects.toThrow(ScopeError)
  })

  it('quyền VIEW không sửa được', async () => {
    const where = { projectId_userId: { projectId: ids.project, userId: ids.editor } }
    await db.projectMember.update({ where, data: { access: 'VIEW' } })
    await expect(editor.scene.create({ data: sceneData(ids.orgA, ids.project, ids.media[0]) })).rejects.toThrow()
    await expect(editor.project.update({ where: { id: ids.project }, data: { revision: 2 } })).rejects.toThrow()
    expect(await editor.project.count()).toBe(1)
    await db.projectMember.update({ where, data: { access: 'EDIT' } })
  })

  it('Client không tự gán người, không sửa skin, tổ chức, user; không xóa project người khác tạo', async () => {
    await expect(
      clientA.projectMember.create({ data: { projectId: ids.project, userId: ids.clientB, access: 'EDIT' } }),
    ).rejects.toThrow(ScopeError)
    await expect(clientA.skin.update({ where: { id: ids.skin }, data: { name: 'x' } })).rejects.toThrow(ScopeError)
    await expect(
      clientA.organization.update({ where: { id: ids.orgA }, data: { projectQuota: 99 } }),
    ).rejects.toThrow(ScopeError)
    await expect(
      clientA.user.update({ where: { id: ids.clientA }, data: { role: 'ADMIN' } }),
    ).rejects.toThrow(ScopeError)
    await expect(clientA.project.delete({ where: { id: ids.project } })).rejects.toThrow()
    await expect(editor.project.delete({ where: { id: ids.project } })).rejects.toThrow(ScopeError)
  })

  it('project do Client tạo: đúng tổ chức, selfService, người tạo nhận EDIT', async () => {
    const created = await clientA.project.create({
      data: { ...projectData('00000000-0000-7000-8000-0000000000a3', ids.orgA, 'own'), selfService: false },
    })
    expect(created).toMatchObject({ organizationId: ids.orgA, createdById: ids.clientA, selfService: true })
    expect(await clientA.project.count({ where: { id: created.id } })).toBe(1)
    await clientA.project.delete({ where: { id: created.id } })
  })

  it('kiểm khóa ngoại được trong transaction', async () => {
    const hotspot = await clientA.$transaction(async (tx) => {
      const scene = await tx.scene.create({ data: sceneData(ids.orgA, ids.project, ids.media[0]) })
      return tx.hotspot.create({
        data: { organizationId: ids.orgA, sceneId: scene.id, type: 'IMAGE', ath: 0, atv: 0 },
      })
    })
    expect(hotspot.organizationId).toBe(ids.orgA)
    await db.scene.delete({ where: { id: hotspot.sceneId } })
  })
})

describe('ràng buộc trong database', () => {
  it('gán Client quyền EDIT bật selfService và không tắt được', async () => {
    const project = await db.project.findUniqueOrThrow({ where: { id: ids.project } })
    expect(project.selfService).toBe(true)
    await expect(db.project.update({ where: { id: ids.project }, data: { selfService: false } })).rejects.toThrow()
  })

  it('khóa ngoại kép chặn liên kết chéo tổ chức', async () => {
    await expect(db.scene.create({ data: sceneData(ids.orgA, ids.project, mediaB) })).rejects.toThrow()
  })

  it('xóa bản ghi được tham chiếu chỉ null cột khóa ngoại, giữ organizationId', async () => {
    const folder = await db.mediaFolder.create({ data: { organizationId: ids.orgA, name: 'f' } })
    await db.media.update({ where: { id: ids.media[1] }, data: { folderId: folder.id } })
    await db.mediaFolder.delete({ where: { id: folder.id } })
    const media = await db.media.findUniqueOrThrow({ where: { id: ids.media[1] } })
    expect(media).toMatchObject({ folderId: null, organizationId: ids.orgA })
  })

  it('CHECK: Client phải có tổ chức, trùng tên thư mục gốc bị chặn', async () => {
    await expect(db.user.create({ data: { email: 'x@example.com', name: 'x', role: 'CLIENT' } })).rejects.toThrow()
    await db.mediaFolder.create({ data: { organizationId: ids.orgA, name: 'dup' } })
    await expect(db.mediaFolder.create({ data: { organizationId: ids.orgA, name: 'dup' } })).rejects.toThrow()
  })
})
