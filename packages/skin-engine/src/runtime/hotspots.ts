import { decodeEntities, h } from './dom'
import type { Krpano, KrpanoElement } from './types'

interface Animated {
  hotspot: KrpanoElement
  kind: string
  scale: number
  rotate: number
  oy: number
}

/** Tooltip và chuyển động của hotspot: engine chỉ ghi `tooltip`, `cms_animation`; phần hiển thị nằm ở đây cho mọi skin */
export function hotspotEffects(container: HTMLElement, krpano: Krpano) {
  const tip = h('div', { class: 'cms-tooltip', role: 'tooltip', hidden: true })
  container.append(tip)
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const hooked = new WeakSet<object>()
  let pointer = { x: 0, y: 0 }
  let animated: Animated[] = []
  let frame = 0

  const place = () => {
    const box = container.getBoundingClientRect()
    const x = Math.min(Math.max(pointer.x - box.left, tip.offsetWidth / 2 + 8), box.width - tip.offsetWidth / 2 - 8)
    const y = pointer.y - box.top
    // Sát mép trên thì hiện bên dưới con trỏ
    tip.style.transform = `translate(${x}px, ${y}px) translate(-50%, ${y < tip.offsetHeight + 24 ? '24px' : 'calc(-100% - 16px)'})`
  }
  const track = (event: PointerEvent) => {
    pointer = { x: event.clientX, y: event.clientY }
    if (!tip.hidden) place()
  }
  container.addEventListener('pointermove', track, true)
  container.addEventListener('pointerdown', track, true)

  const over = (hotspot: KrpanoElement) => {
    const text = decodeEntities(String(hotspot.tooltip ?? ''))
    if (!text) return
    tip.textContent = text
    tip.hidden = false
    place()
  }
  const out = () => {
    tip.hidden = true
  }

  const tick = (now: number) => {
    const t = now / 1000
    for (const { hotspot, kind, scale, rotate, oy } of animated) {
      if (kind === 'bounce') hotspot.oy = oy - Math.abs(Math.sin(t * 3)) * 12
      if (kind === 'rotate') hotspot.rotate = (rotate + t * 45) % 360
      // Khi rê chuột, engine đang phóng to hotspot
      if (kind === 'pulse' && !hotspot.hovering) hotspot.scale = scale * (1 + 0.1 * Math.sin(t * 4))
    }
    frame = requestAnimationFrame(tick)
  }

  return {
    refresh() {
      cancelAnimationFrame(frame)
      out()
      const list = (krpano.get('hotspot') as { getArray(): KrpanoElement[] } | null)?.getArray() ?? []
      const previous = new Map(animated.map((a) => [a.hotspot, a]))
      animated = []
      for (const hotspot of list) {
        if (hotspot.tooltip && !hooked.has(hotspot)) {
          hooked.add(hotspot)
          const add = hotspot.addevent as (event: string, handler: () => void) => void
          add.call(hotspot, 'onover', () => over(hotspot))
          add.call(hotspot, 'onout', out)
        }
        const kind = String(hotspot.cms_animation ?? 'none')
        if (kind === 'none' || kind === 'undefined' || kind === 'null' || still.matches) continue
        // Giữ giá trị gốc đã ghi lần trước, vì giá trị hiện tại đang ở giữa chuyển động
        const known = previous.get(hotspot)
        animated.push(known ? { ...known, kind } : {
          hotspot, kind, scale: Number(hotspot.scale) || 1, rotate: Number(hotspot.rotate) || 0, oy: Number(hotspot.oy) || 0,
        })
      }
      if (animated.length) frame = requestAnimationFrame(tick)
    },
  }
}
