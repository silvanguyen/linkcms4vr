import type { HotspotAction, Id, LocaleCode, LocalizedString, MapPlacement, SkinEvent, SkinRuntime, View } from '@cms4vr/contracts'
import { loadSceneAction } from '@cms4vr/krpano-engine/dist/actions'
import { krpanoLanguage, localize } from '@cms4vr/krpano-engine/dist/text'
import { openDialog, runAction, type ActionContext } from './actions'
import './cms4vr.css'
import { h } from './dom'
import { hotspotEffects } from './hotspots'
import { labels } from './labels'
import type { FormAction, Krpano, KrpanoElement, StartOptions, TourController } from './types'

type LoadScene = Extract<HotspotAction, { type: 'loadScene' }>

declare global {
  interface Window {
    cms4vr?: SkinRuntime & { hotspot(name: string, event?: 'over' | 'out'): void }
    cms4vrStart: typeof start
  }
}

/** Màn hình chờ không được treo mãi khi mạng hỏng */
const READY_TIMEOUT = 15_000

export function start(options: StartOptions): TourController {
  const { container, data } = options
  const { project } = data
  let krpano: Krpano | null = null
  let effects: ReturnType<typeof hotspotEffects> | null = null
  let settings = options.settings
  let locale: LocaleCode = project.defaultLocale
  let scene: Id | null = null
  let ready = false
  let features = ''

  const pano = h('div', { class: 'cms-pano' })
  const root = h('div', { class: 'cms-root' })
  container.classList.add('cms-tour')
  container.append(pano, root)

  const handlers = new Map<SkinEvent, Set<(value: string) => void>>()
  const safely = (task: () => void) => {
    // Lỗi trong mã skin không được làm hỏng tour
    try {
      task()
    } catch (error) {
      console.error('[skin]', error)
      options.onError?.(String(error))
    }
  }
  const emit = (event: SkinEvent, value = '') => {
    for (const handler of [...(handlers.get(event) ?? [])]) safely(() => handler(value))
  }

  const text = (value: LocalizedString) => localize(value, locale, project.defaultLocale)
  const flag = (path: string) => String(krpano?.get(path)) === 'true'

  const loadScene = (action: LoadScene) => {
    if (data.scenes.some((s) => s.id === action.sceneId)) krpano?.call(loadSceneAction(action.sceneId, action))
  }
  const context: ActionContext = {
    container, data, text, loadScene,
    locale: () => locale,
    labels: () => labels(locale),
    openForm,
  }
  function openForm(action: FormAction): void {
    const tools = { runtime, openDialog: (dialog: Parameters<typeof openDialog>[1]) => openDialog(context, dialog) }
    if (options.openForm) return options.openForm(action, tools)
    const label = labels(locale)
    openDialog(context, { title: action.form === 'booking' ? label.book : label.contact, kind: 'form', body: h('p', { text: label.noForm }) })
  }

  const applySettings = () => {
    // Skin chọn kiểu theo tham số bằng CSS thuần: .cms-root[data-font="serif"]
    for (const [key, value] of Object.entries(settings)) {
      if (typeof value === 'boolean' || typeof value === 'string') root.dataset[camel(key)] = String(value)
    }
  }
  applySettings()

  const canFullscreen = () => Boolean(document.fullscreenEnabled || (document as { webkitFullscreenEnabled?: boolean }).webkitFullscreenEnabled)

  const runtime: SkinRuntime = {
    root,
    getScenes: () => data.scenes.map((s) => ({ id: s.id, name: text(s.name), thumbUrl: s.thumbUrl, categoryIds: s.categoryIds })),
    getMenu: () => data.menu,
    getLocale: () => locale,
    getLocales: () => project.locales,
    setLocale(code) {
      if (code === locale || !project.locales.includes(code)) return
      locale = code
      document.documentElement.lang = code
      krpano?.set('language', krpanoLanguage(code))
      emit('localeChange', code)
    },
    loadScene: (sceneId: Id, view?: View) => loadScene({ type: 'loadScene', sceneId, view }),
    run: (action) => runAction(context, action),
    on(event, handler) {
      if (!handlers.has(event)) handlers.set(event, new Set())
      handlers.get(event)!.add(handler)
      // Đăng ký muộn (skin.js tải chậm) vẫn nhận được
      if (event === 'ready' && ready) queueMicrotask(() => safely(() => handler('')))
      return () => void handlers.get(event)?.delete(handler)
    },
    getScene: () => scene,
    text,
    getProject: () => ({ title: text(project.title), description: text(project.description) }),
    getSettings: () => ({ ...settings }),
    getFeatures: () => ({
      gyro: data.plugins.gyro && flag('gyro.isavailable'),
      webvr: data.plugins.webvr && flag('webvr.isavailable'),
      radar: data.plugins.radar,
      map: flag('cms_features.map'),
      fullscreen: canFullscreen(),
    }),
    zoom(steps) {
      if (!krpano || !Number.isFinite(steps)) return
      const fov = Number(krpano.get('view.fov'))
      const min = Number(krpano.get('view.fovmin')) || 1
      const max = Number(krpano.get('view.fovmax')) || 179
      krpano.call(`tween(view.fov, ${Math.min(max, Math.max(min, fov * 0.8 ** steps)).toFixed(3)}, 0.3)`)
    },
    toggleFullscreen() {
      const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void }
      const target = container as HTMLElement & { webkitRequestFullscreen?: () => void }
      if (doc.fullscreenElement ?? doc.webkitFullscreenElement) void (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.())
      else if (target.requestFullscreen) target.requestFullscreen().catch(() => undefined)
      else target.webkitRequestFullscreen?.()
    },
    toggleGyro: () => krpano?.call('if(gyro, gyro.toggle());'),
    enterVr: () => krpano?.call('if(webvr, webvr.enterVR());'),
    setMap(placement: MapPlacement | null) {
      const map = krpano?.get('layer[cms_map]') as KrpanoElement | null | undefined
      if (!map) return
      if (placement) {
        const { align, x, y, width, height } = placement
        Object.assign(map, { align, edge: align, x, y, width, height })
      }
      map.visible = placement !== null
      if (placement) krpano?.call('cms_sync_map();')
    },
    getShareUrl: () => options.shareUrl ?? location.origin + location.pathname,
    callSkinAction(name) {
      if (/^skin_\w+$/.test(name)) krpano?.call(`${name}();`)
    },
  }

  /** Logo nhà cung cấp do engine đặt; skin đọc data-brand và --cms-brand-width để chừa chỗ */
  const readBranding = () => {
    const logo = krpano?.get('layer[cms_brand]') as KrpanoElement | null | undefined
    if (!logo) return
    root.dataset.brand = String(logo.align)
    root.style.setProperty('--cms-brand-width', `${Math.ceil(Number(logo.pixelwidth) || 120)}px`)
  }
  /** Lớp DOM không hiện được trong kính VR và che hình đôi trên điện thoại */
  const vrChanged = () => {
    root.hidden = flag('webvr.isenabled')
  }
  /** Gyro, VR báo có hay không sau khi plugin tải xong */
  const checkFeatures = () => {
    readBranding()
    const next = JSON.stringify(runtime.getFeatures())
    if (next === features) return
    features = next
    emit('featuresChange')
  }
  const markReady = () => {
    if (ready) return
    ready = true
    emit('ready')
    checkFeatures()
    for (const delay of [500, 2000, 5000]) setTimeout(checkFeatures, delay)
  }
  const sceneChanged = () => {
    const name = String(krpano?.get('xml.scene') ?? '').toLowerCase()
    const next = data.scenes.find((s) => s.xmlName === name)?.id ?? null
    effects?.refresh()
    if (next === null || next === scene) return
    scene = next
    emit('sceneChange', next)
  }

  window.cms4vr = {
    ...runtime,
    hotspot(name, event) {
      const actions = data.hotspots[name]
      const action = event === 'over' ? actions?.onOver : event === 'out' ? actions?.onOut : actions?.action
      if (action) runAction(context, action)
    },
  }
  document.documentElement.lang = locale

  if (options.skinScript) {
    const script = h('script', { src: options.skinScript })
    script.addEventListener('error', () => options.onError?.(`Không tải được ${options.skinScript}`))
    document.head.append(script)
  }

  options.embed({
    target: pano,
    xml: options.xml === undefined ? 'index.xml' : options.xml,
    // Không cho URL của trang đổi cấu hình viewer
    passQueryParameters: false,
    onready: (instance: Krpano) => {
      krpano = instance
      effects = hotspotEffects(container, instance)
      instance.events.addListener('onnewscene', sceneChanged)
      instance.events.addListener('onpreviewcomplete', markReady)
      instance.events.addListener('ondisplaystereochange', vrChanged)
      instance.events.addListener('onloadcomplete', () => {
        sceneChanged()
        markReady()
      })
      // Người xem có thể đổi ngôn ngữ trước khi viewer nạp xong
      if (locale !== project.defaultLocale) instance.set('language', krpanoLanguage(locale))
      options.onKrpano?.(instance)
    },
    onerror: (message: string) => {
      options.onError?.(message)
      markReady()
    },
  })
  setTimeout(markReady, READY_TIMEOUT)

  return {
    runtime,
    updateSettings(next, css) {
      settings = next
      let style = document.getElementById('cms4vr-settings')
      if (!style) document.head.append((style = h('style', { id: 'cms4vr-settings' })))
      style.textContent = css
      applySettings()
      emit('settingsChange')
    },
    refreshHotspots: () => effects?.refresh(),
  }
}

const camel = (key: string) => key.replace(/_(\w)/g, (_, c: string) => c.toUpperCase())

window.cms4vrStart = start
