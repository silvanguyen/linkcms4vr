import { createPrismaClient } from './client'
import { loadRootEnv } from './env'
import type { PrismaClient, Role } from './generated/prisma/client'
import { hashPassword } from './password'

export const SEED_IDS = {
  orgA: '00000000-0000-7000-8000-00000000000a',
  orgB: '00000000-0000-7000-8000-00000000000b',
  superAdmin: '00000000-0000-7000-8000-000000000001',
  admin: '00000000-0000-7000-8000-000000000002',
  editor: '00000000-0000-7000-8000-000000000003',
  clientA: '00000000-0000-7000-8000-000000000004',
  clientB: '00000000-0000-7000-8000-000000000005',
  skin: '00000000-0000-7000-8000-000000000010',
  skinVersion: '00000000-0000-7000-8000-000000000011',
  project: '00000000-0000-7000-8000-000000000020',
  media: ['00000000-0000-7000-8000-000000000031', '00000000-0000-7000-8000-000000000032'],
  scenes: ['00000000-0000-7000-8000-000000000041', '00000000-0000-7000-8000-000000000042'],
} as const

const GB = 1024n ** 3n

/** Chạy lại nhiều lần được. Media mẫu chưa có file thật (M02 tạo tile). */
export async function seed(db: PrismaClient, password: string): Promise<void> {
  const ids = SEED_IDS
  for (const [id, slug, name] of [
    [ids.orgA, 'sunrise', 'Sunrise Resort'],
    [ids.orgB, 'riverside', 'Riverside Hotel'],
  ] as const) {
    await db.organization.upsert({
      where: { id },
      update: {},
      create: { id, slug, name, storageQuotaBytes: 5n * GB, projectQuota: 3 },
    })
  }

  const passwordHash = await hashPassword(password)
  const users: [string, string, string, Role, string?][] = [
    [ids.superAdmin, 'superadmin@example.com', 'Super Admin', 'SUPER_ADMIN'],
    [ids.admin, 'admin@example.com', 'Quản trị viên', 'ADMIN'],
    [ids.editor, 'editor@example.com', 'Biên tập viên', 'EDITOR'],
    [ids.clientA, 'client-a@example.com', 'Khách hàng A', 'CLIENT', ids.orgA],
    [ids.clientB, 'client-b@example.com', 'Khách hàng B', 'CLIENT', ids.orgB],
  ]
  for (const [id, email, name, role, organizationId] of users) {
    await db.user.upsert({
      where: { id },
      update: { passwordHash, status: 'ACTIVE' },
      create: { id, email, name, role, organizationId, passwordHash, status: 'ACTIVE' },
    })
  }

  const skinId = await seedSkin(db)

  await db.project.upsert({
    where: { id: ids.project },
    update: { skinId },
    create: {
      id: ids.project,
      organizationId: ids.orgA,
      slug: 'sunrise-resort',
      title: { vi: 'Khu nghỉ Sunrise', en: 'Sunrise Resort' },
      description: { vi: 'Tour mẫu', en: 'Sample tour' },
      skinId,
      createdById: ids.admin,
    },
  })

  const names = [{ vi: 'Sảnh', en: 'Lobby' }, { vi: 'Hồ bơi', en: 'Pool' }]
  for (const [i, name] of names.entries()) {
    const mediaId = ids.media[i]!
    await db.media.upsert({
      where: { id: mediaId },
      update: {},
      create: {
        id: mediaId, organizationId: ids.orgA, type: 'PANORAMA', status: 'READY', name: name.vi,
        mimeType: 'image/jpeg', sizeBytes: 0n, storageKey: `seed/${mediaId}.jpg`, createdById: ids.admin,
      },
    })
    const sceneId = ids.scenes[i]!
    await db.scene.upsert({
      where: { id: sceneId },
      update: {},
      create: {
        id: sceneId, organizationId: ids.orgA, projectId: ids.project, mediaId, name, position: i,
        view: { hlookat: 0, vlookat: 0, fov: 100 },
      },
    })
    await db.mediaUsage.upsert({
      where: { mediaId_ownerType_ownerId: { mediaId, ownerType: 'SCENE', ownerId: sceneId } },
      update: {},
      create: { mediaId, ownerType: 'SCENE', ownerId: sceneId, organizationId: ids.orgA },
    })
  }
  await db.project.update({ where: { id: ids.project }, data: { startSceneId: ids.scenes[0] } })

  for (const [userId, access] of [[ids.editor, 'EDIT'], [ids.clientA, 'EDIT']] as const) {
    await db.projectMember.upsert({
      where: { projectId_userId: { projectId: ids.project, userId } },
      update: { access },
      create: { projectId: ids.project, userId, access },
    })
  }
}

/**
 * Project mẫu dùng Minimal Clean. Nội dung thật do API nạp từ skins/ khi khởi động; ở đây chỉ giữ chỗ để có id cố định.
 * Database cũ còn skin "placeholder" thì được đổi sang.
 */
async function seedSkin(db: PrismaClient): Promise<string> {
  const { skin: id, skinVersion } = SEED_IDS
  const slug = 'minimal-clean'
  const synced = await db.skin.findUnique({ where: { slug } })
  if (synced) return synced.id
  const identity = { slug, name: 'Minimal Clean' }
  await db.skin.upsert({ where: { id }, update: identity, create: { id, ...identity, builtin: true } })
  await db.skinVersion.upsert({
    where: { id: skinVersion },
    update: {},
    create: {
      id: skinVersion,
      skinId: id,
      number: 1,
      status: 'RELEASED',
      manifest: {
        schemaVersion: 1, ...identity, version: '0.1.0', runtimeApi: 1, entry: { xml: 'skin.xml' }, thumbnail: 'thumbnail.jpg', params: [],
      },
      files: { 'skin.xml': '<krpano></krpano>' },
    },
  })
  await db.skin.update({ where: { id }, data: { currentVersionId: skinVersion } })
  return id
}

async function main(): Promise<void> {
  loadRootEnv()
  if (process.env.NODE_ENV === 'production') throw new Error('Không chạy seed dữ liệu mẫu trên production')
  const password = process.env.SEED_PASSWORD
  if (!password || !process.env.DATABASE_URL) throw new Error('Thiếu SEED_PASSWORD hoặc DATABASE_URL trong .env')
  const db = createPrismaClient(process.env.DATABASE_URL)
  try {
    await seed(db, password)
    console.log('✔ Đã tạo dữ liệu mẫu. Đăng nhập: superadmin@example.com (mật khẩu: SEED_PASSWORD trong .env)')
  } finally {
    await db.$disconnect()
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(error)
    process.exit(1)
  })
}
