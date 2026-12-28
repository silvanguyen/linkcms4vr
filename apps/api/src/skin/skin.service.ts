import {
  isAdminRole,
  SkinManifest,
  type CreateSkinRequest,
  type ImportSkinRequest,
  type Page,
  type ReleaseSkinRequest,
  type RestoreSkinRequest,
  type SkinDetail,
  type SkinFileList,
  type SkinFiles,
  type SkinListQuery,
  type SkinParamsResponse,
  type SkinSummary,
  type SkinVersionInfo,
  type UpdateSkinRequest,
} from '@cms4vr/contracts'
import type { Prisma, RequestScope } from '@cms4vr/db'
import {
  assertSkinLimits,
  assertSkinPath,
  decodeSkinFile,
  encodeSkinFile,
  isBinaryPath,
  readSkinZip,
  SkinError,
  skinFileSize,
  starterSkin,
  validateSkin,
  withIdentity,
  writeSkinZip,
} from '@cms4vr/skin-engine'
import { Injectable } from '@nestjs/common'
import type { z } from 'zod'
import { ApiError } from '../common/api-error'
import { listArgs } from '../common/list'
import { ScopedDbService } from '../database/scoped-db.service'
import { serializable } from './serializable'

const DETAIL = {
  currentVersion: { select: { number: true } },
  versions: { where: { status: 'DRAFT' }, select: { id: true } },
  _count: { select: { projects: { where: { deletedAt: null } } } },
} as const satisfies Prisma.SkinInclude
type DetailRow = Prisma.SkinGetPayload<{ include: typeof DETAIL }>

const toSummary = (s: { id: string; slug: string; name: string; currentVersionId: string | null }): SkinSummary => ({
  id: s.id,
  slug: s.slug,
  name: s.name,
  versionId: s.currentVersionId,
})
const toDetail = (s: DetailRow): SkinDetail => ({
  ...toSummary(s),
  organizationId: s.organizationId,
  builtin: s.builtin,
  clonedFromId: s.clonedFromId,
  currentVersion: s.currentVersion?.number ?? null,
  hasDraft: s.versions.length > 0,
  projectCount: s._count.projects,
  archivedAt: s.archivedAt?.toISOString() ?? null,
  updatedAt: s.updatedAt.toISOString(),
})

const THUMBNAIL_TYPES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }
const NOT_FOUND = () => new ApiError('NOT_FOUND', 'Không tìm thấy skin')

/** Lỗi trong gói skin là lỗi đầu vào của người gọi */
function checked<T>(run: () => T): T {
  try {
    return run()
  } catch (error) {
    if (!(error instanceof SkinError)) throw error
    throw new ApiError('VALIDATION_FAILED', error.message, error.issues.map((i) => ({
      path: i.line ? `${i.path}:${i.line}` : i.path,
      message: i.message,
    })))
  }
}

/** Quyền theo role đã kiểm ở controller. ScopedDb lọc skin dùng riêng của tổ chức khác. */
@Injectable()
export class SkinService {
  constructor(private readonly dbs: ScopedDbService) {}

  async list(scope: RequestScope, query: z.output<typeof SkinListQuery>): Promise<Page<SkinSummary | SkinDetail>> {
    const db = this.dbs.for(scope)
    const admin = isAdminRole(scope.role)
    const where: Prisma.SkinWhereInput = {
      ...(query.q ? { name: { contains: query.q, mode: 'insensitive' } } : {}),
      // Staff chọn tổ chức: skin dùng chung cộng skin riêng của tổ chức đó. Client bị bỏ qua tham số này.
      ...(query.organizationId && scope.role !== 'CLIENT' ? { AND: { OR: [{ organizationId: null }, { organizationId: query.organizationId }] } } : {}),
      ...(admin ? { archivedAt: query.archived ? { not: null } : null } : { archivedAt: null, currentVersionId: { not: null } }),
    }
    const args = { where, ...listArgs(query, ['name', 'createdAt', 'updatedAt'], 'name') }
    const [items, total] = await Promise.all([
      admin ? db.skin.findMany({ ...args, include: DETAIL }).then((rows) => rows.map(toDetail)) : db.skin.findMany(args).then((rows) => rows.map(toSummary)),
      db.skin.count({ where }),
    ])
    return { items, page: query.page, pageSize: query.pageSize, total }
  }

  async get(scope: RequestScope, id: string): Promise<SkinSummary | SkinDetail> {
    const db = this.dbs.for(scope)
    if (isAdminRole(scope.role)) {
      const row = await db.skin.findUnique({ where: { id }, include: DETAIL })
      if (!row) throw NOT_FOUND()
      return toDetail(row)
    }
    // Skin đã lưu trữ vẫn đọc được vì project cũ có thể đang dùng
    const row = await db.skin.findUnique({ where: { id } })
    if (!row?.currentVersionId) throw NOT_FOUND()
    return toSummary(row)
  }

  async params(scope: RequestScope, id: string): Promise<SkinParamsResponse> {
    const version = await this.currentVersion(scope, id, { id: true, manifest: true })
    return { skinId: id, versionId: version.id, params: SkinManifest.parse(version.manifest).params }
  }

  async thumbnail(scope: RequestScope, id: string): Promise<{ type: string; bytes: Uint8Array }> {
    const version = await this.currentVersion(scope, id, { manifest: true, files: true })
    const path = SkinManifest.parse(version.manifest).thumbnail
    const content = (version.files as SkinFiles)[path]
    const type = THUMBNAIL_TYPES[path.split('.').at(-1)!.toLowerCase()]
    if (content === undefined || !type) throw new ApiError('NOT_FOUND', 'Skin chưa có ảnh đại diện')
    return { type, bytes: decodeSkinFile(content) }
  }

  // ── Từ đây trở xuống chỉ Admin trở lên gọi được ──

  create(scope: RequestScope, input: CreateSkinRequest): Promise<SkinDetail> {
    return this.insert(scope, input, starterSkin(input), 'skin.create')
  }

  async clone(scope: RequestScope, id: string, input: CreateSkinRequest): Promise<SkinDetail> {
    const source = await this.currentVersion(scope, id, { files: true })
    return this.insert(scope, input, source.files as SkinFiles, 'skin.clone', id)
  }

  async import(scope: RequestScope, zip: Uint8Array, input: ImportSkinRequest): Promise<SkinDetail> {
    const files = checked(() => readSkinZip(zip))
    const manifest = checked(() => validateSkin(files))
    return this.insert(scope, { slug: input.slug ?? manifest.slug, name: input.name ?? manifest.name, organizationId: input.organizationId }, files, 'skin.import')
  }

  async export(scope: RequestScope, id: string): Promise<{ slug: string; zip: Uint8Array }> {
    const skin = await this.dbs.for(scope).skin.findUnique({ where: { id }, include: { currentVersion: true } })
    if (!skin?.currentVersion) throw NOT_FOUND()
    return { slug: skin.slug, zip: writeSkinZip(skin.slug, skin.currentVersion.files as SkinFiles) }
  }

  async update(scope: RequestScope, id: string, input: UpdateSkinRequest): Promise<SkinDetail> {
    const db = this.dbs.for(scope)
    await this.editable(db, id)
    if (input.organizationId) {
      const outside = await db.project.count({ where: { skinId: id, organizationId: { not: input.organizationId } } })
      if (outside > 0) throw new ApiError('IN_USE', 'Skin đang được project của tổ chức khác dùng')
    }
    const row = await db.skin.update({
      where: { id },
      data: {
        name: input.name,
        organizationId: input.organizationId,
        ...(input.archived === undefined ? {} : { archivedAt: input.archived ? new Date() : null }),
      },
      include: DETAIL,
    })
    await this.audit(scope, 'skin.update', id, input)
    return toDetail(row)
  }

  async remove(scope: RequestScope, id: string): Promise<void> {
    const db = this.dbs.for(scope)
    await this.editable(db, id)
    // Database chặn xóa khi còn project dùng (IN_USE); khi đó dùng lưu trữ
    await db.skin.delete({ where: { id } })
    await this.audit(scope, 'skin.delete', id, {})
  }

  async listFiles(scope: RequestScope, id: string, number?: number): Promise<SkinFileList> {
    const version = await this.version(scope, id, number)
    const files = version.files as SkinFiles
    return {
      version: version.number,
      status: version.status,
      files: Object.keys(files).sort().map((path) => ({ path, size: skinFileSize(files[path]!), binary: isBinaryPath(path) })),
    }
  }

  async readFile(scope: RequestScope, id: string, path: string, number?: number): Promise<Uint8Array> {
    const files = (await this.version(scope, id, number)).files as SkinFiles
    if (!Object.hasOwn(files, path)) throw new ApiError('NOT_FOUND', 'Không tìm thấy file')
    return decodeSkinFile(files[path]!)
  }

  /** Ghi vào bản nháp. Nháp được phép còn lỗi; chỉ kiểm toàn bộ lúc phát hành. */
  async writeFile(scope: RequestScope, id: string, path: string, bytes: Uint8Array): Promise<SkinFileList> {
    const content = checked(() => encodeSkinFile(path, bytes))
    return this.editDraft(scope, id, (files) => ({ ...files, [path]: content }))
  }

  async deleteFile(scope: RequestScope, id: string, path: string): Promise<SkinFileList> {
    checked(() => assertSkinPath(path))
    return this.editDraft(scope, id, (files) => {
      if (!Object.hasOwn(files, path)) throw new ApiError('NOT_FOUND', 'Không tìm thấy file')
      return Object.fromEntries(Object.entries(files).filter(([p]) => p !== path))
    })
  }

  async listVersions(scope: RequestScope, id: string): Promise<SkinVersionInfo[]> {
    const db = this.dbs.for(scope)
    const skin = await db.skin.findUnique({ where: { id } })
    if (!skin) throw NOT_FOUND()
    const rows = await db.skinVersion.findMany({ where: { skinId: id }, orderBy: { number: 'desc' }, omit: { files: true, manifest: true } })
    return rows.map((v) => ({
      number: v.number,
      status: v.status,
      current: v.id === skin.currentVersionId,
      note: v.note,
      createdById: v.createdById,
      createdAt: v.createdAt.toISOString(),
    }))
  }

  /** Phát hành bản nháp: kiểm cả gói rồi chốt, từ đó không sửa được nữa */
  async release(scope: RequestScope, id: string, input: ReleaseSkinRequest): Promise<SkinDetail> {
    const number = await serializable(this.dbs.for(scope), async (tx) => {
      const skin = await this.editable(tx, id)
      const draft = await tx.skinVersion.findFirst({ where: { skinId: id, status: 'DRAFT' } })
      if (!draft) throw new ApiError('VALIDATION_FAILED', 'Không có thay đổi nào để phát hành')
      const files = draft.files as SkinFiles
      const manifest = checked(() => validateSkin(files))
      if (manifest.slug !== skin.slug) {
        throw new ApiError('VALIDATION_FAILED', 'Không đổi được slug của skin', [{ path: 'skin.json', message: `slug phải là "${skin.slug}"` }])
      }
      await tx.skinVersion.update({ where: { id: draft.id }, data: { status: 'RELEASED', manifest, note: input.note ?? null, createdById: scope.userId } })
      await tx.skin.update({ where: { id }, data: { currentVersionId: draft.id } })
      return draft.number
    })
    await this.audit(scope, 'skin.release', id, { number })
    return this.get(scope, id) as Promise<SkinDetail>
  }

  /** Khôi phục tạo phiên bản mới có nội dung cũ, nên lịch sử không bao giờ mất */
  async restore(scope: RequestScope, id: string, number: number, input: RestoreSkinRequest): Promise<SkinDetail> {
    await serializable(this.dbs.for(scope), async (tx) => {
      await this.editable(tx, id)
      const source = await tx.skinVersion.findUnique({ where: { skinId_number: { skinId: id, number } } })
      if (source?.status !== 'RELEASED') throw new ApiError('NOT_FOUND', 'Không tìm thấy phiên bản')
      const drafts = await tx.skinVersion.count({ where: { skinId: id, status: 'DRAFT' } })
      if (drafts && !input.discardDraft) {
        throw new ApiError('VERSION_CONFLICT', 'Skin còn bản nháp chưa phát hành. Hãy phát hành hoặc đồng ý bỏ bản nháp.')
      }
      await tx.skinVersion.deleteMany({ where: { skinId: id, status: 'DRAFT' } })
      const version = await tx.skinVersion.create({
        data: {
          skinId: id,
          number: await nextNumber(tx, id),
          status: 'RELEASED',
          manifest: source.manifest as Prisma.InputJsonValue,
          files: source.files as Prisma.InputJsonValue,
          note: `Khôi phục từ phiên bản ${number}`,
          createdById: scope.userId,
        },
      })
      await tx.skin.update({ where: { id }, data: { currentVersionId: version.id } })
    })
    await this.audit(scope, 'skin.restore', id, { number })
    return this.get(scope, id) as Promise<SkinDetail>
  }

  /**
   * Cho module khác (preview, publish) lấy gói để gọi `resolveSkin`. Không trả thẳng kết quả ra API.
   * `versionId` null: bản hiện hành.
   */
  async loadPackage(scope: RequestScope, id: string, versionId: string | null): Promise<{ versionId: string; files: SkinFiles }> {
    const version = versionId
      ? await this.dbs.for(scope).skinVersion.findFirst({ where: { id: versionId, skinId: id } })
      : await this.currentVersion(scope, id, { id: true, files: true })
    if (!version) throw NOT_FOUND()
    return { versionId: version.id, files: version.files as SkinFiles }
  }

  private async insert(
    scope: RequestScope,
    input: CreateSkinRequest,
    source: SkinFiles,
    action: string,
    clonedFromId?: string,
  ): Promise<SkinDetail> {
    const files = checked(() => withIdentity(source, { slug: input.slug, name: input.name }))
    const manifest = checked(() => validateSkin(files))
    const organizationId = input.organizationId ?? null
    const id = await serializable(this.dbs.for(scope), async (tx) => {
      if (organizationId && (await tx.organization.count({ where: { id: organizationId } })) === 0) {
        throw new ApiError('NOT_FOUND', 'Không tìm thấy tổ chức')
      }
      const skin = await tx.skin.create({ data: { slug: input.slug, name: input.name, organizationId, clonedFromId } })
      const version = await tx.skinVersion.create({
        data: { skinId: skin.id, number: 1, status: 'RELEASED', manifest, files, createdById: scope.userId },
      })
      await tx.skin.update({ where: { id: skin.id }, data: { currentVersionId: version.id } })
      return skin.id
    })
    await this.audit(scope, action, id, { slug: input.slug, organizationId, clonedFromId })
    return this.get(scope, id) as Promise<SkinDetail>
  }

  private async editDraft(scope: RequestScope, id: string, change: (files: SkinFiles) => SkinFiles): Promise<SkinFileList> {
    await serializable(this.dbs.for(scope), async (tx) => {
      const skin = await this.editable(tx, id)
      const draft = await tx.skinVersion.findFirst({ where: { skinId: id, status: 'DRAFT' } })
      const base = draft ?? (skin.currentVersionId ? await tx.skinVersion.findUnique({ where: { id: skin.currentVersionId } }) : null)
      const files = change((base?.files ?? {}) as SkinFiles)
      checked(() => assertSkinLimits(files))
      if (draft) await tx.skinVersion.update({ where: { id: draft.id }, data: { files } })
      else {
        await tx.skinVersion.create({
          data: {
            skinId: id,
            number: await nextNumber(tx, id),
            files,
            // Được thay bằng manifest đã kiểm khi phát hành
            manifest: (base?.manifest ?? {}) as Prisma.InputJsonValue,
            createdById: scope.userId,
          },
        })
      }
    })
    return this.listFiles(scope, id)
  }

  private async editable(db: Pick<ReturnType<ScopedDbService['for']>, 'skin'>, id: string) {
    const skin = await db.skin.findUnique({ where: { id } })
    if (!skin) throw NOT_FOUND()
    if (skin.builtin) throw new ApiError('FORBIDDEN', 'Skin có sẵn chỉ đọc. Hãy clone rồi sửa bản clone.')
    return skin
  }

  private async currentVersion<S extends Prisma.SkinVersionSelect>(scope: RequestScope, id: string, select: S) {
    const db = this.dbs.for(scope)
    const skin = await db.skin.findUnique({ where: { id }, select: { currentVersionId: true } })
    const version = skin?.currentVersionId && (await db.skinVersion.findUnique({ where: { id: skin.currentVersionId }, select }))
    if (!version) throw NOT_FOUND()
    return version as Prisma.SkinVersionGetPayload<{ select: S }>
  }

  private async version(scope: RequestScope, id: string, number?: number) {
    const db = this.dbs.for(scope)
    const version = number
      ? await db.skinVersion.findUnique({ where: { skinId_number: { skinId: id, number } } })
      : ((await db.skinVersion.findFirst({ where: { skinId: id, status: 'DRAFT' } })) ??
        (await db.skinVersion.findFirst({ where: { skinId: id, currentOf: { isNot: null } } })))
    if (!version) throw new ApiError('NOT_FOUND', 'Không tìm thấy phiên bản')
    return version
  }

  private async audit(scope: RequestScope, action: string, id: string, data: object): Promise<void> {
    await this.dbs.for(scope).auditLog.create({ data: { actorId: scope.userId, action, entityType: 'Skin', entityId: id, data } })
  }
}

async function nextNumber(tx: Pick<ReturnType<ScopedDbService['for']>, 'skinVersion'>, skinId: string): Promise<number> {
  const last = await tx.skinVersion.aggregate({ where: { skinId }, _max: { number: true } })
  return (last._max.number ?? 0) + 1
}
