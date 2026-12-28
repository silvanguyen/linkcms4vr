import { z } from 'zod'
import { Alpha, AssetUrl, Ath, Atv, HexColor, Id, LocalizedString, SafeUrl, View } from './common'

export const MediaRef = z.object({
  url: AssetUrl,
  thumbUrl: AssetUrl.optional(),
  alt: LocalizedString.optional(),
  type: z.enum(['image', 'video', 'audio']),
})
export type MediaRef = z.infer<typeof MediaRef>

export const HotspotAction = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('loadScene'),
    sceneId: Id,
    view: View.optional(),
    transition: z.enum(['blend', 'slide', 'zoom', 'none']).optional(),
  }),
  z.object({ type: z.literal('openInfo'), title: LocalizedString, body: LocalizedString }),
  z.object({ type: z.literal('openPopup'), url: SafeUrl, title: LocalizedString.optional() }),
  z.object({ type: z.literal('openGallery'), items: z.array(MediaRef) }),
  z.object({ type: z.literal('openUrl'), url: SafeUrl, target: z.enum(['_blank', '_top']) }),
  z.object({ type: z.literal('playMedia'), url: AssetUrl, media: z.enum(['video', 'audio']) }),
  z.object({ type: z.literal('openRoom'), roomId: Id }),
  z.object({ type: z.literal('openForm'), form: z.enum(['booking', 'contact']), roomId: Id.optional() }),
])
export type HotspotAction = z.infer<typeof HotspotAction>

export const HotspotEdge = z.enum([
  'center', 'top', 'bottom', 'left', 'right', 'lefttop', 'righttop', 'leftbottom', 'rightbottom',
])
export const HotspotAnimation = z.enum(['none', 'pulse', 'bounce', 'rotate'])

const base = {
  id: Id,
  styleId: Id.optional(),
  ath: Ath,
  atv: Atv,
  scale: z.number().positive().optional(),
  alpha: Alpha.optional(),
  rotate: z.number().optional(),
  distorted: z.boolean().optional(),
  edge: HotspotEdge.optional(),
  animation: HotspotAnimation.optional(),
  hoverScale: z.number().positive().optional(),
  tooltip: LocalizedString.optional(),
  action: HotspotAction.optional(),
  onOver: HotspotAction.optional(),
  onOut: HotspotAction.optional(),
  advancedXmlAttributes: z.record(z.string(), z.string()).optional(),
}

export const Hotspot = z.discriminatedUnion('type', [
  z.object({
    ...base,
    type: z.literal('image'),
    iconUrl: AssetUrl.optional(),
    width: z.number().positive().optional(),
    height: z.number().positive().optional(),
  }),
  z.object({
    ...base,
    type: z.literal('text'),
    text: LocalizedString,
    textStyle: z
      .object({ color: HexColor.optional(), fontSize: z.number().positive().optional(), background: HexColor.optional() })
      .optional(),
  }),
  z.object({
    ...base,
    type: z.literal('polygon'),
    points: z.array(z.object({ ath: Ath, atv: Atv })).min(3),
    fill: z.object({ color: HexColor, alpha: Alpha }),
    border: z.object({ color: HexColor, alpha: Alpha, width: z.number().min(0) }),
  }),
  z.object({
    ...base,
    type: z.literal('video'),
    videoUrl: AssetUrl,
    posterUrl: AssetUrl.optional(),
    width: z.number().positive(),
    height: z.number().positive(),
    autoplay: z.boolean(),
    loop: z.boolean(),
  }),
  z.object({
    ...base,
    type: z.literal('audio'),
    audioUrl: AssetUrl,
    iconUrl: AssetUrl.optional(),
    loop: z.boolean(),
    volume: z.number().min(0).max(1),
  }),
])
export type Hotspot = z.infer<typeof Hotspot>

export const HotspotStyle = z.object({
  id: Id,
  name: z.string(),
  iconUrl: AssetUrl.optional(),
  scale: z.number().positive().optional(),
  edge: HotspotEdge.optional(),
  distorted: z.boolean().optional(),
  animation: HotspotAnimation.optional(),
})
export type HotspotStyle = z.infer<typeof HotspotStyle>
