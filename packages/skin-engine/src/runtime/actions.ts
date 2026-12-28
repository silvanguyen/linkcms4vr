import type { HotspotAction, LocalizedString, MediaRef } from '@cms4vr/contracts'
import type { TourData } from '@cms4vr/krpano-engine'
import { h, isSafeUrl, safeHtml } from './dom'
import type { Labels } from './labels'
import type { DialogHandle, DialogOptions, FormAction } from './types'

export interface ActionContext {
  container: HTMLElement
  data: TourData
  locale(): string
  labels(): Labels
  text(value: LocalizedString): string
  loadScene(action: Extract<HotspotAction, { type: 'loadScene' }>): void
  openForm(action: FormAction): void
}

/** <dialog> modal: trình duyệt lo bẫy focus, phím Esc và trả focus về nút đã mở */
export function openDialog(ctx: ActionContext, { title, kind, body, onClose }: DialogOptions): DialogHandle {
  const heading = h('h2', { class: 'cms-dialog__title', text: title })
  const element = h(
    'dialog',
    { class: `cms-dialog cms-dialog--${kind}`, 'aria-label': title || kind },
    h('header', { class: 'cms-dialog__header' }, heading,
      h('button', { type: 'button', class: 'cms-dialog__close', 'aria-label': ctx.labels().close, text: '✕', onclick: () => element.close() })),
    h('div', { class: 'cms-dialog__body' }, body),
  )
  element.addEventListener('click', (event) => event.target === element && element.close())
  element.addEventListener('close', () => {
    element.remove()
    onClose?.()
  })
  // Nằm trong container để vẫn hiện khi đang toàn màn hình
  ctx.container.append(element)
  element.showModal()
  return { element, close: () => element.close() }
}

const mediaElement = (item: MediaRef, alt: string): HTMLElement => {
  if (item.type === 'image') return h('img', { src: item.url, alt })
  return h(item.type, { src: item.url, controls: true, playsinline: true, poster: item.type === 'video' ? item.thumbUrl : undefined })
}

function gallery(ctx: ActionContext, items: MediaRef[]): HTMLElement {
  const label = ctx.labels()
  const stage = h('div', { class: 'cms-gallery__stage' })
  const caption = h('p', { class: 'cms-gallery__caption', 'aria-live': 'polite' })
  const thumbs = h('div', { class: 'cms-gallery__thumbs' })
  let index = 0
  const show = (next: number) => {
    index = (next + items.length) % items.length
    const item = items[index]!
    const alt = item.alt ? ctx.text(item.alt) : ''
    stage.replaceChildren(mediaElement(item, alt))
    caption.textContent = [`${index + 1}/${items.length}`, alt].filter(Boolean).join(' · ')
    ;[...thumbs.children].forEach((el, i) => el.setAttribute('aria-current', String(i === index)))
  }
  const step = (name: 'previous' | 'next', by: number) =>
    h('button', { type: 'button', class: `cms-gallery__${name}`, 'aria-label': label[name], text: by < 0 ? '‹' : '›', onclick: () => show(index + by) })
  const root = h('div', { class: 'cms-gallery' }, h('div', { class: 'cms-gallery__main' }, stage), caption)
  if (items.length > 1) {
    root.firstElementChild!.append(step('previous', -1), step('next', 1))
    thumbs.append(...items.map((item, i) =>
      h('button', { type: 'button', 'aria-label': `${label.image} ${i + 1}`, onclick: () => show(i) },
        ...(item.type === 'image' || item.thumbUrl ? [h('img', { src: item.thumbUrl ?? item.url, alt: '', loading: 'lazy' })] : ['▶']))))
    root.append(thumbs)
    // Nghe trên cả hộp thoại: lúc mới mở, focus nằm ở nút đóng
    queueMicrotask(() => root.closest('dialog')?.addEventListener('keydown', (event) => {
      // Trong video, phím mũi tên là để tua
      if ((event.target as Element).matches('video, audio')) return
      if (event.key === 'ArrowLeft') show(index - 1)
      if (event.key === 'ArrowRight') show(index + 1)
    }))
  }
  show(0)
  return root
}

function room(ctx: ActionContext, item: TourData['rooms'][number], close: () => void): HTMLElement {
  const label = ctx.labels()
  const facts: [string, string][] = []
  if (item.areaM2) facts.push([label.area, `${item.areaM2} m²`])
  if (item.capacity) facts.push([label.capacity, `${item.capacity} ${label.people}`])
  if (item.view && ctx.text(item.view)) facts.push([label.view, ctx.text(item.view)])
  if (item.openingHours && ctx.text(item.openingHours)) facts.push([label.hours, ctx.text(item.openingHours)])
  for (const entry of Object.entries(item.attributes ?? {})) facts.push(entry)

  const root = h('div', { class: 'cms-room' })
  if (item.gallery.length) root.append(gallery(ctx, item.gallery))
  if (item.price) {
    const { amount, currency, unit } = item.price
    const suffix = { NIGHT: label.perNight, MONTH: label.perMonth, TOTAL: '' }[unit]
    root.append(h('p', { class: 'cms-room__price', text: `${formatMoney(amount, currency, ctx.locale())} ${suffix}`.trim() }))
  }
  if (facts.length) root.append(h('dl', { class: 'cms-room__facts' }, ...facts.flatMap(([k, v]) => [h('dt', { text: k }), h('dd', { text: v })])))
  root.append(h('div', { class: 'cms-richtext' }, safeHtml(ctx.text(item.description))))
  if (item.features.length) root.append(h('ul', { class: 'cms-room__features' }, ...item.features.map((f) => h('li', { text: ctx.text(f) }))))
  const form = item.kind === 'ROOM' ? 'booking' : 'contact'
  if (item.kind !== 'AMENITY') {
    root.append(h('button', {
      type: 'button', class: 'cms-button', text: form === 'booking' ? label.book : label.contact,
      onclick: () => {
        close()
        ctx.openForm({ type: 'openForm', form, roomId: item.id })
      },
    }))
  }
  return root
}

function formatMoney(amount: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount)
  } catch {
    return `${amount} ${currency}`
  }
}

export function runAction(ctx: ActionContext, action: HotspotAction): void {
  switch (action.type) {
    case 'loadScene':
      return ctx.loadScene(action)
    case 'openInfo':
      openDialog(ctx, { title: ctx.text(action.title), kind: 'info', body: h('div', { class: 'cms-richtext' }, safeHtml(ctx.text(action.body))) })
      return
    case 'openPopup': {
      if (!isSafeUrl(action.url)) return
      // mailto:, tel: không hiển thị được trong khung
      if (!/^https?:/i.test(action.url)) return void window.open(action.url, '_blank', 'noopener')
      const title = action.title ? ctx.text(action.title) : new URL(action.url).hostname
      openDialog(ctx, {
        title,
        kind: 'popup',
        body: h('div', { class: 'cms-popup' },
          h('iframe', { src: action.url, title, sandbox: 'allow-scripts allow-same-origin allow-forms allow-popups', referrerpolicy: 'no-referrer', allowfullscreen: true }),
          // Nhiều trang cấm nhúng iframe, nên luôn có đường mở ngoài
          h('a', { href: action.url, target: '_blank', rel: 'noopener noreferrer', text: ctx.labels().openLink })),
      })
      return
    }
    case 'openGallery':
      if (action.items.length) openDialog(ctx, { title: '', kind: 'gallery', body: gallery(ctx, action.items) })
      return
    case 'openUrl':
      if (isSafeUrl(action.url)) window.open(action.url, action.target, action.target === '_blank' ? 'noopener' : '')
      return
    case 'playMedia': {
      const player = mediaElement({ type: action.media, url: action.url }, '') as HTMLMediaElement
      openDialog(ctx, { title: '', kind: 'media', body: player, onClose: () => player.pause() })
      // Trình duyệt có thể chặn tự phát; người xem vẫn còn nút bấm
      void Promise.resolve(player.play()).catch(() => undefined)
      return
    }
    case 'openRoom': {
      const item = ctx.data.rooms.find((r) => r.id === action.roomId)
      if (!item) return
      const slot = h('div')
      const dialog = openDialog(ctx, { title: ctx.text(item.name), kind: 'room', body: slot })
      slot.replaceWith(room(ctx, item, dialog.close))
      return
    }
    case 'openForm':
      ctx.openForm(action)
  }
}
