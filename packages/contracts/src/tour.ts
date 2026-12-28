import { z } from 'zod'
import { AssetUrl, CubeUrl, Id, LocaleCode, LocalizedString, SafeUrl, View } from './common'
import { Hotspot, HotspotAction, HotspotStyle, MediaRef } from './hotspot'

export const BrandingPosition = z.enum(['top-left', 'top-right', 'bottom-left', 'bottom-right'])

export const TourProject = z.object({
  id: Id,
  slug: z.string(),
  title: LocalizedString,
  description: LocalizedString,
  selfService: z.boolean(),
  defaultLocale: LocaleCode,
  locales: z.array(LocaleCode).refine((l) => l.includes('vi') && l.includes('en'), 'locales phải có vi và en'),
  startSceneId: Id,
  branding: z.object({ logoUrl: AssetUrl, href: SafeUrl.optional(), position: BrandingPosition }),
  seo: z
    .object({
      title: LocalizedString.optional(),
      description: LocalizedString.optional(),
      ogImageUrl: AssetUrl.optional(),
      noindex: z.boolean().optional(),
    })
    .optional(),
})
export type TourProject = z.infer<typeof TourProject>

export const SceneImage = z.discriminatedUnion('type', [
  z.object({ type: z.literal('sphere'), url: AssetUrl }),
  z.object({ type: z.literal('cube'), url: CubeUrl, multires: z.string().regex(/^\d+(,\d+)*$/).optional() }),
])

export const SceneView = View.extend({
  fovmin: z.number().optional(),
  fovmax: z.number().optional(),
  vlookatmin: z.number().optional(),
  vlookatmax: z.number().optional(),
})

export const MapPosition = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  heading: z.number().optional(),
})

export const SceneDoc = z.object({
  id: Id,
  name: LocalizedString,
  categoryIds: z.array(Id),
  thumbUrl: AssetUrl,
  previewUrl: AssetUrl.optional(),
  image: SceneImage,
  view: SceneView,
  mapPosition: MapPosition.optional(),
  hotspots: z.array(Hotspot),
  advancedXml: z.string().optional(),
})
export type SceneDoc = z.infer<typeof SceneDoc>

export interface MenuNode {
  id: Id
  label: LocalizedString
  icon?: string
  action: HotspotAction | null
  children: MenuNode[]
}

export const MENU_MAX_DEPTH = 5

const MenuNodeShape: z.ZodType<MenuNode> = z.lazy(() =>
  z.object({
    id: Id,
    label: LocalizedString,
    icon: z.string().optional(),
    action: HotspotAction.nullable(),
    children: z.array(MenuNodeShape),
  }),
)
const depth = (n: MenuNode): number => 1 + Math.max(0, ...n.children.map(depth))
export const MenuNode = MenuNodeShape.refine((n) => depth(n) <= MENU_MAX_DEPTH, `Menu tối đa ${MENU_MAX_DEPTH} cấp`)

export const RoomKind = z.enum(['ROOM', 'APARTMENT', 'AMENITY'])
export const PriceUnit = z.enum(['NIGHT', 'MONTH', 'TOTAL'])

export const RoomInfo = z.object({
  id: Id,
  kind: RoomKind,
  name: LocalizedString,
  description: LocalizedString,
  price: z.object({ amount: z.number().min(0), currency: z.string().length(3), unit: PriceUnit }).optional(),
  areaM2: z.number().positive().optional(),
  capacity: z.number().int().positive().optional(),
  view: LocalizedString.optional(),
  features: z.array(LocalizedString),
  gallery: z.array(MediaRef),
  openingHours: LocalizedString.optional(),
  attributes: z.record(z.string(), z.string()).optional(),
})
export type RoomInfo = z.infer<typeof RoomInfo>

export const SkinParamValues = z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]))

export const TourDocument = z.object({
  schemaVersion: z.literal(1),
  project: TourProject,
  scenes: z.array(SceneDoc),
  menu: z.array(MenuNode),
  skin: z.object({ skinId: Id, versionId: Id, params: SkinParamValues }),
  hotspotStyles: z.array(HotspotStyle),
  rooms: z.array(RoomInfo),
  plugins: z.object({
    gyro: z.boolean(),
    webvr: z.boolean(),
    radar: z.boolean(),
    map: z.object({ provider: z.enum(['none', 'openstreetmap', 'google']), apiKey: z.string().optional() }),
  }),
  advancedXml: z.string().optional(),
})
export type TourDocument = z.infer<typeof TourDocument>
