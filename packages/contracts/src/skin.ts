import { z } from 'zod'
import { HexColor, Id, LocaleCode, LocalizedString, View } from './common'
import type { HotspotAction } from './hotspot'
import { PageQuery } from './rest'
import type { MenuNode } from './tour'

const paramBase = {
  key: z.string().regex(/^[a-z][a-z0-9_]{0,40}$/),
  label: LocalizedString,
  group: LocalizedString.optional(),
}

export const SkinParam = z.discriminatedUnion('type', [
  z.object({ ...paramBase, type: z.literal('color'), default: HexColor }),
  z.object({ ...paramBase, type: z.literal('boolean'), default: z.boolean() }),
  z.object({
    ...paramBase,
    type: z.literal('number'),
    default: z.number(),
    min: z.number(),
    max: z.number(),
    step: z.number().positive().optional(),
  }),
  z.object({
    ...paramBase,
    type: z.literal('enum'),
    default: z.string(),
    options: z.array(z.object({ value: z.string(), label: LocalizedString })).min(1),
  }),
  z.object({ ...paramBase, type: z.literal('image'), default: z.string().nullable() }),
  z.object({
    ...paramBase,
    type: z.literal('text'),
    // Chặn tiền tố để giá trị không bị krpano diễn giải
    default: z.string().refine((v) => !/^\s*(calc|get|data|link):/i.test(v), 'Giá trị không được phép'),
    maxLength: z.number().int().positive(),
  }),
])
export type SkinParam = z.infer<typeof SkinParam>

export const SkinSlug = z.string().regex(/^[a-z0-9-]{2,50}$/)

export const SkinManifest = z.object({
  schemaVersion: z.literal(1),
  slug: SkinSlug,
  name: z.string().min(1),
  version: z.string().regex(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/),
  runtimeApi: z.literal(1),
  entry: z.object({
    xml: z.literal('skin.xml'),
    css: z.literal('skin.css').optional(),
    js: z.literal('skin.js').optional(),
  }),
  thumbnail: z.string(),
  params: z.array(SkinParam),
})
export type SkinManifest = z.infer<typeof SkinManifest>

/** Nội dung file trong gói skin: chữ UTF-8, hoặc base64 với file nhị phân */
export const SkinFileContent = z.union([z.string(), z.strictObject({ base64: z.base64() })])
export type SkinFileContent = z.infer<typeof SkinFileContent>
/** Đường dẫn tương đối trong gói → nội dung */
export type SkinFiles = Record<string, SkinFileContent>

/** Giá trị tham số sau khi ghép, gửi cho skin. Ảnh là URL, null khi không có */
export type SkinSettings = Record<string, string | number | boolean | null>

export type SkinEvent = 'ready' | 'sceneChange' | 'localeChange' | 'settingsChange' | 'featuresChange'

/** Chỗ đặt bản đồ, tính bằng pixel từ góc `align` của khung tour */
export interface MapPlacement {
  align: 'lefttop' | 'righttop' | 'leftbottom' | 'rightbottom'
  x: number
  y: number
  width: number
  height: number
}

/** window.cms4vr trong trang viewer (runtimeApi 1). Skin chỉ dùng giao diện này. */
export interface SkinRuntime {
  getScenes(): { id: Id; name: string; thumbUrl: string; categoryIds: Id[] }[]
  getMenu(): MenuNode[]
  getLocale(): LocaleCode
  getLocales(): LocaleCode[]
  setLocale(code: LocaleCode): void
  loadScene(id: Id, view?: View): void
  run(action: HotspotAction): void
  on(event: SkinEvent, handler: (value: string) => void): () => void
  root: unknown // HTMLElement ở phía trình duyệt

  /** Scene đang mở, null khi tour chưa nạp xong */
  getScene(): Id | null
  /** Chuỗi theo ngôn ngữ đang chọn, thiếu bản dịch thì dùng ngôn ngữ mặc định */
  text(value: LocalizedString): string
  getProject(): { title: string; description: string }
  getSettings(): SkinSettings
  getFeatures(): { gyro: boolean; webvr: boolean; radar: boolean; map: boolean; fullscreen: boolean }
  /** Số dương phóng to, số âm thu nhỏ; 1 là một nấc */
  zoom(steps: number): void
  toggleFullscreen(): void
  toggleGyro(): void
  enterVr(): void
  /** Hiện bản đồ ở vị trí cho trước; null để ẩn */
  setMap(placement: MapPlacement | null): void
  /** Link để chia sẻ tour, không chứa token preview */
  getShareUrl(): string
  /** Gọi action `skin_*` khai báo trong skin.xml của chính skin */
  callSkinAction(name: `skin_${string}`): void
}

// ── REST ──

export const SkinListQuery = PageQuery.extend({
  organizationId: Id.optional(),
  archived: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
})

/** Bản gửi cho mọi role: không có mã, phiên bản nháp hay tổ chức sở hữu */
export const SkinSummary = z.object({
  id: Id,
  slug: SkinSlug,
  name: z.string(),
  versionId: Id.nullable(),
})
export type SkinSummary = z.infer<typeof SkinSummary>

/** Bản cho Admin trở lên */
export const SkinDetail = SkinSummary.extend({
  organizationId: Id.nullable(),
  builtin: z.boolean(),
  clonedFromId: Id.nullable(),
  currentVersion: z.number().int().nullable(),
  /** Có bản nháp chưa phát hành */
  hasDraft: z.boolean(),
  projectCount: z.number().int(),
  archivedAt: z.string().nullable(),
  updatedAt: z.string(),
})
export type SkinDetail = z.infer<typeof SkinDetail>

/** Schema tham số để dựng form tùy biến */
export const SkinParamsResponse = z.object({ skinId: Id, versionId: Id, params: z.array(SkinParam) })
export type SkinParamsResponse = z.infer<typeof SkinParamsResponse>

const skinName = z.string().trim().min(1).max(100)
export const CreateSkinRequest = z.object({
  name: skinName,
  slug: SkinSlug,
  /** Bỏ trống hoặc null: dùng chung cho mọi tổ chức */
  organizationId: Id.nullish(),
})
export type CreateSkinRequest = z.infer<typeof CreateSkinRequest>

/** Đi cùng file ZIP trong multipart; bỏ trống thì lấy theo skin.json */
export const ImportSkinRequest = CreateSkinRequest.partial()
export type ImportSkinRequest = z.infer<typeof ImportSkinRequest>

export const UpdateSkinRequest = z.object({
  name: skinName.optional(),
  organizationId: Id.nullable().optional(),
  archived: z.boolean().optional(),
})
export type UpdateSkinRequest = z.infer<typeof UpdateSkinRequest>

/** `version` là số phiên bản; bỏ trống thì lấy bản nháp, không có nháp thì lấy bản hiện hành */
export const SkinVersionQuery = z.object({ version: z.coerce.number().int().positive().optional() })
export const SkinVersionNumber = z.coerce.number().int().positive()

export const SkinFileList = z.object({
  version: z.number().int(),
  status: z.enum(['DRAFT', 'RELEASED']),
  files: z.array(z.object({ path: z.string(), size: z.number().int(), binary: z.boolean() })),
})
export type SkinFileList = z.infer<typeof SkinFileList>

export const SkinVersionInfo = z.object({
  number: z.number().int(),
  status: z.enum(['DRAFT', 'RELEASED']),
  current: z.boolean(),
  note: z.string().nullable(),
  createdById: Id.nullable(),
  createdAt: z.string(),
})
export type SkinVersionInfo = z.infer<typeof SkinVersionInfo>

export const ReleaseSkinRequest = z.object({ note: z.string().trim().max(500).optional() })
export type ReleaseSkinRequest = z.infer<typeof ReleaseSkinRequest>

/** Còn bản nháp thì phải đồng ý bỏ nháp mới khôi phục được */
export const RestoreSkinRequest = z.object({ discardDraft: z.boolean().default(false) })
export type RestoreSkinRequest = z.infer<typeof RestoreSkinRequest>
