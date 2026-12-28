import type { HotspotAction, Id, View } from '@cms4vr/contracts'
import { sceneName } from './names'
import { formatNumber } from './xml'

type LoadScene = Extract<HotspotAction, { type: 'loadScene' }>
export type HotspotEvent = 'click' | 'over' | 'out'

const BLENDS: Record<NonNullable<LoadScene['transition']>, string> = {
  blend: 'BLEND(0.5)',
  slide: 'SLIDEBLEND(0.5, 0, 0.2)',
  zoom: 'ZOOMBLEND(0.8, 2)',
  none: 'NOBLEND',
}

/**
 * Mọi chuỗi action chỉ gồm ID do hệ thống sinh, số và từ khóa cố định. Chữ và URL của người dùng nằm trong data.json hoặc
 * thuộc tính `cms_*` và được đọc bằng get().
 */
export function loadSceneAction(sceneId: Id, options: { view?: View; transition?: LoadScene['transition'] } = {}): string {
  const load = `loadscene(${sceneName(sceneId)}, null, MERGE, ${BLENDS[options.transition ?? 'blend']});`
  if (!options.view) return load
  const { hlookat, vlookat, fov } = options.view
  return `${load} lookat(${[hlookat, vlookat, fov].map(formatNumber).join(', ')});`
}

const RUNTIME_ACTIONS: Record<HotspotEvent, string> = {
  click: 'js(cms4vr.hotspot(get(name)));',
  over: "js(cms4vr.hotspot(get(name), 'over'));",
  out: "js(cms4vr.hotspot(get(name), 'out'));",
}

/** `hasScene` = false khi scene đích đã tắt hoặc bị xóa: trả undefined để không sinh liên kết hỏng */
export function hotspotAction(
  action: HotspotAction | undefined,
  event: HotspotEvent,
  hasScene: (id: Id) => boolean,
): string | undefined {
  if (!action) return undefined
  if (action.type !== 'loadScene') return RUNTIME_ACTIONS[event]
  return hasScene(action.sceneId) ? loadSceneAction(action.sceneId, action) : undefined
}

export const hoverScaleAction = (scale: number): string => `tween(scale, ${formatNumber(scale)}, 0.2);`
export const toggleAudioAction = (loop: boolean, volume: number): string =>
  `cms_toggle_audio(${loop}, ${formatNumber(volume)});`

export const joinActions = (...actions: (string | undefined)[]): string | undefined =>
  actions.filter(Boolean).join(' ') || undefined
