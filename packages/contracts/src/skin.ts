import { z } from 'zod'
import { HexColor, Id, LocaleCode, LocalizedString, View } from './common'
import type { HotspotAction } from './hotspot'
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

/** window.cms4vr trong trang viewer (runtimeApi 1) */
export interface SkinRuntime {
  getScenes(): { id: Id; name: string; thumbUrl: string; categoryIds: Id[] }[]
  getMenu(): MenuNode[]
  getLocale(): LocaleCode
  getLocales(): LocaleCode[]
  setLocale(code: LocaleCode): void
  loadScene(id: Id, view?: View): void
  run(action: HotspotAction): void
  on(event: 'sceneChange' | 'localeChange', handler: (value: string) => void): () => void
  root: unknown // HTMLElement ở phía trình duyệt
}
