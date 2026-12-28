import type { Hotspot, HotspotStyle, Id, SceneDoc } from '@cms4vr/contracts'
import { hotspotAction, hoverScaleAction, joinActions, toggleAudioAction } from './actions'
import type { AssetResolver } from './assets'
import type { BuildIssue, IssueCode } from './issues'
import { DEFAULT_STYLE, hotspotName, hotspotStyleName, hotspotTextKey, hotspotTooltipKey } from './names'
import { HOTSPOT_ATTRIBUTES, isKnownAttribute } from './schema'
import type { Translations } from './text'
import { mentionsBranding } from './validate'
import { el, type XmlAttrs, type XmlElement } from './xml'

export interface HotspotContext {
  scene: SceneDoc
  asset: AssetResolver
  translations: Translations
  styles: ReadonlyMap<Id, HotspotStyle>
  hasScene: (id: Id) => boolean
  report: (issue: BuildIssue) => void
}

const color = (hex: string) => `0x${hex.slice(1).toUpperCase()}`

export function hotspotStyleElement(style: HotspotStyle, asset: AssetResolver): XmlElement {
  return el('style', {
    name: hotspotStyleName(style.id),
    url: style.iconUrl && asset(style.iconUrl),
    scale: style.scale,
    edge: style.edge,
    distorted: style.distorted,
    cms_animation: style.animation,
  })
}

export function hotspotElement(hotspot: Hotspot, ctx: HotspotContext): XmlElement {
  const issue = (code: IssueCode, message: string, severity: BuildIssue['severity'] = 'warning') =>
    ctx.report({ severity, code, message, sceneId: ctx.scene.id, hotspotId: hotspot.id })

  const style = hotspot.styleId ? ctx.styles.get(hotspot.styleId) : undefined
  if (hotspot.styleId && !style) issue('MISSING_STYLE', 'Hotspot dùng kiểu không còn tồn tại, tạm dùng kiểu mặc định')
  for (const action of [hotspot.action, hotspot.onOver, hotspot.onOut]) {
    if (action?.type === 'loadScene' && !ctx.hasScene(action.sceneId)) {
      issue('MISSING_SCENE', 'Hotspot trỏ tới scene đã tắt hoặc đã xóa, liên kết bị bỏ qua')
    }
  }

  const usesIcon = hotspot.type === 'image' || hotspot.type === 'audio'
  const isPolygon = hotspot.type === 'polygon'
  // Hotspot không dùng icon nhận giá trị của kiểu trực tiếp, nếu không url của kiểu sẽ biến nó thành hotspot ảnh
  const inherited = usesIcon ? undefined : style
  const scale = hotspot.scale ?? inherited?.scale
  const baseScale = hotspot.scale ?? style?.scale ?? 1
  const hover = isPolygon ? undefined : hotspot.hoverScale

  const attrs: XmlAttrs = {
    name: hotspotName(hotspot.id),
    style: usesIcon ? [DEFAULT_STYLE, ...(style ? [hotspotStyleName(style.id)] : [])].join('|') : undefined,
    ...typeAttributes(hotspot, ctx),
    ...(isPolygon
      ? {}
      : {
          ath: hotspot.ath,
          atv: hotspot.atv,
          scale,
          rotate: hotspot.rotate,
          distorted: hotspot.distorted ?? inherited?.distorted,
          edge: hotspot.edge ?? inherited?.edge,
        }),
    alpha: hotspot.alpha,
    tooltip: ctx.translations.add(hotspotTooltipKey(hotspot.id), hotspot.tooltip),
    cms_animation: hotspot.animation ?? inherited?.animation,
    onclick: joinActions(ownClick(hotspot), hotspotAction(hotspot.action, 'click', ctx.hasScene)),
    onover: joinActions(
      hover && hoverScaleAction(baseScale * hover) || undefined,
      hotspotAction(hotspot.onOver, 'over', ctx.hasScene),
    ),
    onout: joinActions(
      hover && hoverScaleAction(baseScale) || undefined,
      hotspotAction(hotspot.onOut, 'out', ctx.hasScene),
    ),
  }

  for (const [name, value] of Object.entries(hotspot.advancedXmlAttributes ?? {})) {
    const problem = advancedAttributeProblem(name, value, attrs)
    if (problem) issue(problem[0], problem[1], 'error')
    else attrs[name.toLowerCase()] = value
  }
  const points = isPolygon ? hotspot.points.map((p) => el('point', { ath: p.ath, atv: p.atv })) : []
  return el('hotspot', attrs, points)
}

function typeAttributes(hotspot: Hotspot, { asset, translations }: HotspotContext): XmlAttrs {
  switch (hotspot.type) {
    case 'image':
      return { url: hotspot.iconUrl && asset(hotspot.iconUrl), width: hotspot.width, height: hotspot.height }
    case 'text': {
      const { color: textColor = '#FFFFFF', fontSize = 16, background = '#000000' } = hotspot.textStyle ?? {}
      return {
        type: 'text',
        text: translations.add(hotspotTextKey(hotspot.id), hotspot.text),
        css: `color:${textColor.toUpperCase()}; font-size:${fontSize}px;`,
        bgcolor: color(background),
        bgalpha: 0.6,
        padding: '6 10',
      }
    }
    case 'polygon':
      return {
        fillcolor: color(hotspot.fill.color),
        fillalpha: hotspot.fill.alpha,
        bordercolor: color(hotspot.border.color),
        borderalpha: hotspot.border.alpha,
        borderwidth: hotspot.border.width,
      }
    case 'video':
      return {
        url: '%VIEWER%/plugins/videoplayer.js',
        videourl: asset(hotspot.videoUrl),
        posterurl: hotspot.posterUrl && asset(hotspot.posterUrl),
        width: hotspot.width,
        height: hotspot.height,
        pausedonstart: !hotspot.autoplay,
        loop: hotspot.loop,
      }
    case 'audio':
      return { url: hotspot.iconUrl && asset(hotspot.iconUrl), cms_audiourl: asset(hotspot.audioUrl) }
  }
}

function ownClick(hotspot: Hotspot): string | undefined {
  if (hotspot.type === 'audio') return toggleAudioAction(hotspot.loop, hotspot.volume)
  // Có action riêng thì bấm là chạy action, không phải bật/tắt video
  if (hotspot.type === 'video' && !hotspot.action) return 'togglepause();'
  return undefined
}

/** Dùng cho M07 để báo lỗi ngay khi lưu. `generated` là các thuộc tính engine đã sinh cho hotspot này */
export function advancedAttributeProblem(
  name: string,
  value: string,
  generated: XmlAttrs = {},
): [IssueCode, string] | undefined {
  const key = name.toLowerCase()
  const base = key.split('.')[0]!
  if (!/^[a-z][a-z0-9_]*(\.[a-z0-9_-]+)*$/.test(key) || base.startsWith('cms_') || !isKnownAttribute(HOTSPOT_ATTRIBUTES, key)) {
    return ['UNKNOWN_ATTRIBUTE', `Thuộc tính "${name}" không dùng được cho hotspot`]
  }
  if (base === 'name' || base === 'style' || generated[base] !== undefined) {
    return ['OVERRIDES_GENERATED', `Thuộc tính "${name}" do hệ thống sinh, sửa trong trình soạn hotspot`]
  }
  if (mentionsBranding(value)) return ['PROTECTED_BRANDING', 'Không được tham chiếu tới logo nhà cung cấp']
  return undefined
}
