// Minimal Clean. Chỉ dùng window.cms4vr (docs/CONTRACTS.md mục 8), không gọi thẳng KRPano.
;(() => {
  const { cms4vr } = window
  const root = cms4vr.root

  const TEXT = {
    vi: {
      controls: 'Điều khiển tour', menu: 'Menu', previous: 'Scene trước', next: 'Scene sau', scenes: 'Danh sách scene', zoomIn: 'Phóng to',
      zoomOut: 'Thu nhỏ', map: 'Bản đồ', info: 'Thông tin', share: 'Chia sẻ', language: 'Ngôn ngữ', gyro: 'Xoay theo điện thoại',
      vr: 'Kính VR', fullscreen: 'Toàn màn hình', more: 'Thêm', close: 'Đóng', copy: 'Sao chép liên kết', copied: 'Đã sao chép',
      shareVia: 'Chia sẻ qua ứng dụng…', link: 'Liên kết tour', loading: 'Đang tải tour…',
    },
    en: {
      controls: 'Tour controls', menu: 'Menu', previous: 'Previous scene', next: 'Next scene', scenes: 'Scenes', zoomIn: 'Zoom in',
      zoomOut: 'Zoom out', map: 'Map', info: 'Information', share: 'Share', language: 'Language', gyro: 'Follow phone movement',
      vr: 'VR headset', fullscreen: 'Fullscreen', more: 'More', close: 'Close', copy: 'Copy link', copied: 'Copied',
      shareVia: 'Share with an app…', link: 'Tour link', loading: 'Loading tour…',
    },
  }
  const t = (key) => (cms4vr.getLocale().startsWith('vi') ? TEXT.vi : TEXT.en)[key]

  const ICONS = {
    menu: 'M4 7h16M4 12h16M4 17h16',
    previous: 'M15 5l-7 7 7 7',
    next: 'M9 5l7 7-7 7',
    scenes: 'M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z',
    zoomIn: 'M12 5v14M5 12h14',
    zoomOut: 'M5 12h14',
    map: 'M9 4L3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5L9 4zM9 4v13.5M15 6.5V20',
    info: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v5.5M12 7.5v.1',
    share: 'M12 15V3.5M8 7l4-3.5L16 7M5 12v8h14v-8',
    language: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c5 5.5 5 12.5 0 18M12 3c-5 5.5-5 12.5 0 18',
    gyro: 'M8 3h8v18H8zM4 8c-1.5 2.5-1.5 5.5 0 8M20 8c1.5 2.5 1.5 5.5 0 8',
    vr: 'M3 8h18v9h-6l-3-3-3 3H3zM7.5 12h.1M16.5 12h.1',
    fullscreen: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    more: 'M5 12h.1M12 12h.1M19 12h.1',
    close: 'M6 6l12 12M18 6L6 18',
  }
  const icon = (name) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', '0 0 24 24')
    svg.setAttribute('aria-hidden', 'true')
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', ICONS[name])
    svg.append(path)
    return svg
  }

  /** `text` là chữ thuần, `on*` là hàm, còn lại là thuộc tính */
  const h = (tag, props = {}, ...children) => {
    const element = document.createElement(tag)
    for (const [key, value] of Object.entries(props)) {
      if (value === undefined || value === false) continue
      if (typeof value === 'function') element.addEventListener(key.slice(2), value)
      else if (key === 'text') element.textContent = value
      else element.setAttribute(key, value === true ? '' : value)
    }
    element.append(...children)
    return element
  }

  let settings = cms4vr.getSettings()
  let features = cms4vr.getFeatures()
  let mapOpen = false
  let openPanel = null
  let opener = null

  // ── Khung ──
  const top = h('div', { class: 'sk-top' })
  const watermark = h('img', { class: 'sk-watermark', alt: '', hidden: true })
  const bar = h('div', { class: 'sk-bar', role: 'toolbar' })
  const panel = h('section', { class: 'sk-panel', hidden: true })
  const loading = h('div', { class: 'sk-loading', role: 'status' })
  root.append(top, watermark, bar, panel, loading)

  const sceneIndex = () => cms4vr.getScenes().findIndex((s) => s.id === cms4vr.getScene())
  const step = (by) => {
    const scenes = cms4vr.getScenes()
    if (scenes.length) cms4vr.loadScene(scenes[(sceneIndex() + by + scenes.length) % scenes.length].id)
  }

  // ── Các nút. `secondary` chuyển vào bảng "Thêm" trên màn hình nhỏ ──
  const many = () => cms4vr.getScenes().length > 1
  const CONTROLS = [
    { id: 'menu', panel: true, on: () => settings.show_menu && cms4vr.getMenu().length > 0 },
    { id: 'previous', run: () => step(-1), on: () => settings.show_navigation && many() },
    { id: 'scenes', panel: true, on: () => settings.show_scenes && many() },
    { id: 'next', run: () => step(1), on: () => settings.show_navigation && many() },
    { id: 'zoomOut', run: () => cms4vr.zoom(-1), secondary: true, on: () => settings.show_zoom },
    { id: 'zoomIn', run: () => cms4vr.zoom(1), secondary: true, on: () => settings.show_zoom },
    { id: 'map', run: () => toggleMap(), secondary: true, pressed: () => mapOpen, on: () => settings.show_map && features.map },
    { id: 'info', panel: true, secondary: true, on: () => settings.show_info },
    { id: 'share', panel: true, secondary: true, on: () => settings.show_share },
    { id: 'language', panel: true, secondary: true, on: () => settings.show_language && cms4vr.getLocales().length > 1 },
    { id: 'gyro', run: () => cms4vr.toggleGyro(), secondary: true, on: () => settings.show_gyro && features.gyro },
    { id: 'vr', run: () => cms4vr.enterVr(), secondary: true, on: () => settings.show_vr && features.webvr },
    { id: 'fullscreen', run: () => cms4vr.toggleFullscreen(), secondary: true, on: () => settings.show_fullscreen && features.fullscreen },
    { id: 'more', panel: true, more: true, on: () => CONTROLS.some((c) => c.secondary && c.on()) },
  ]
  // Nút được giữ nguyên giữa các lần vẽ: thay nút giữa lúc người xem đang bấm sẽ làm mất cú bấm và focus
  const buttons = new Map(CONTROLS.map((control) => [control.id, h('button', {
    type: 'button',
    class: control.more ? 'sk-more' : control.secondary ? 'sk-secondary' : undefined,
    'data-id': control.id,
    onclick: () => (control.panel ? toggle(control.id) : control.run()),
  }, icon(control.id))]))
  function renderBar() {
    bar.setAttribute('aria-label', t('controls'))
    const shown = CONTROLS.filter((c) => c.on())
    for (const control of shown) {
      const button = buttons.get(control.id)
      button.setAttribute('aria-label', t(control.id))
      if (control.panel) button.setAttribute('aria-expanded', String(openPanel === control.id))
      if (control.pressed) button.setAttribute('aria-pressed', String(control.pressed()))
    }
    const next = shown.map((c) => buttons.get(c.id))
    if (next.length !== bar.childElementCount || next.some((button, i) => button !== bar.children[i])) bar.replaceChildren(...next)
    bar.hidden = next.length === 0
  }
  bar.addEventListener('keydown', (event) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!by) return
    const visible = [...bar.children].filter((b) => b.offsetParent)
    visible[(visible.indexOf(document.activeElement) + by + visible.length) % visible.length]?.focus()
    event.preventDefault()
  })

  // ── Bảng bên ──
  const item = (label, props = {}, ...before) => h('button', { type: 'button', class: 'sk-item', ...props }, ...before, h('span', { text: label }))
  const list = (items) => h('ul', {}, ...items.map((i) => h('li', {}, i)))

  const menuTree = (nodes) =>
    h('ul', {}, ...nodes.map((node) => {
      const label = cms4vr.text(node.label)
      if (!node.children.length) {
        return h('li', {}, item(label, {
          'aria-current': node.action?.type === 'loadScene' && node.action.sceneId === cms4vr.getScene() ? 'true' : undefined,
          onclick: () => {
            if (!node.action) return
            // Hộp thoại sẽ trả focus về nút mở bảng
            close(true)
            cms4vr.run(node.action)
          },
        }))
      }
      const children = menuTree(node.children)
      children.hidden = !expanded.has(node.id)
      const button = item(label, {
        'aria-expanded': String(!children.hidden),
        onclick: () => {
          children.hidden = !children.hidden
          button.setAttribute('aria-expanded', String(!children.hidden))
          if (children.hidden) expanded.delete(node.id)
          else expanded.add(node.id)
          if (node.action) cms4vr.run(node.action)
        },
      })
      button.append(icon('next'))
      return h('li', {}, button, children)
    }))
  const expanded = new Set()

  const PANELS = {
    menu: () => menuTree(cms4vr.getMenu()),
    scenes: () => list(cms4vr.getScenes().map((scene) =>
      item(scene.name, {
        'aria-current': scene.id === cms4vr.getScene() ? 'true' : undefined,
        onclick: () => cms4vr.loadScene(scene.id),
      }, h('img', { src: scene.thumbUrl, alt: '', loading: 'lazy' })))),
    language: () => {
      const name = (code) => new Intl.DisplayNames([code], { type: 'language' }).of(code)
      return list(cms4vr.getLocales().map((code) => item(name(code), {
        lang: code,
        'aria-current': code === cms4vr.getLocale() ? 'true' : undefined,
        onclick: () => cms4vr.setLocale(code),
      })))
    },
    info: () => {
      const { title, description } = cms4vr.getProject()
      return h('div', {}, h('p', {}, h('strong', { text: title })), ...(description ? [h('p', { text: description })] : []))
    },
    share: () => {
      const url = cms4vr.getShareUrl()
      const input = h('input', { type: 'text', readonly: true, value: url, 'aria-label': t('link'), onfocus: () => input.select() })
      const copy = item(t('copy'), {
        onclick: async () => {
          try {
            await navigator.clipboard.writeText(url)
          } catch {
            // Trong iframe, clipboard có thể bị chặn
            input.focus()
            document.execCommand('copy')
          }
          copy.querySelector('span').textContent = t('copied')
        },
      })
      const native = navigator.share
        ? [item(t('shareVia'), { onclick: () => navigator.share({ title: cms4vr.getProject().title, url }).catch(() => {}) })]
        : []
      return h('div', {}, input, copy, ...native)
    },
    more: () => list(CONTROLS.filter((c) => c.secondary && c.on()).map((control) =>
      item(t(control.id), {
        'aria-pressed': control.pressed ? String(control.pressed()) : undefined,
        onclick: () => {
          if (control.panel) return show(control.id)
          control.run()
          // Zoom thường bấm nhiều lần nên giữ bảng mở
          if (!control.id.startsWith('zoom')) close(true)
        },
      }, icon(control.id)))),
  }

  function renderPanel() {
    if (!openPanel) return
    const scroll = panel.querySelector('.sk-panel__body')?.scrollTop ?? 0
    const index = [...panel.querySelectorAll('button, input')].indexOf(document.activeElement)
    const body = h('div', { class: 'sk-panel__body' }, PANELS[openPanel]())
    panel.setAttribute('aria-label', t(openPanel))
    panel.replaceChildren(
      h('header', {}, h('h2', { text: t(openPanel) }),
        h('button', { type: 'button', 'aria-label': t('close'), onclick: () => close(true) }, icon('close'))),
      body,
    )
    body.scrollTop = scroll
    // Vẽ lại (đổi scene, đổi ngôn ngữ) không làm mất vị trí bàn phím
    if (index >= 0) panel.querySelectorAll('button, input')[index]?.focus()
  }
  function show(id) {
    openPanel = id
    panel.hidden = false
    panel.replaceChildren()
    renderPanel()
    renderBar()
    const first = panel.querySelector('.sk-panel__body :is(button, input)') ?? panel.querySelector('button')
    first.focus()
  }
  function close(returnFocus) {
    openPanel = null
    panel.hidden = true
    renderBar()
    if (returnFocus && opener) buttons.get(opener).focus()
  }
  function toggle(id) {
    if (openPanel === id) return close(true)
    opener = id
    show(id)
  }
  root.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !openPanel) return
    event.stopPropagation()
    close(true)
  })

  // ── Bản đồ: nằm trong canvas, ở góc không vướng thanh điều khiển, bảng và logo nhà cung cấp ──
  function placeMap() {
    if (!mapOpen) return cms4vr.setMap(null)
    const narrow = root.clientWidth < 768
    const brand = root.dataset.brand ?? ''
    const align = settings.panel_side === 'right' ? 'leftbottom' : 'rightbottom'
    const barHere = !narrow && settings.control_position !== 'top' && bar.getBoundingClientRect().bottom > root.clientHeight - 100
    const lift = narrow || barHere || brand === align ? (narrow && brand.endsWith('bottom') ? 132 : 80) : 16
    const width = Math.min(320, root.clientWidth - 24)
    cms4vr.setMap({ align, x: narrow ? 12 : 16, y: lift, width, height: Math.min(220, Math.round(root.clientHeight * 0.3)) })
  }
  function toggleMap() {
    mapOpen = !mapOpen
    placeMap()
    renderBar()
  }
  new ResizeObserver(() => mapOpen && placeMap()).observe(root)

  // ── Logo, tên scene, ảnh chìm, màn hình chờ ──
  function renderTop() {
    const scene = cms4vr.getScenes()[sceneIndex()]
    top.replaceChildren(
      ...(settings.logo ? [h('img', { src: settings.logo, alt: cms4vr.getProject().title })] : []),
      ...(settings.show_title && scene ? [h('strong', { text: scene.name, 'aria-live': 'polite' })] : []),
    )
    watermark.hidden = !settings.watermark
    if (settings.watermark) watermark.src = settings.watermark
  }
  function renderLoading() {
    loading.replaceChildren(
      ...(settings.logo ? [h('img', { src: settings.logo, alt: '' })] : []),
      h('strong', { text: cms4vr.getProject().title }),
      h('p', { text: settings.welcome_text || t('loading') }),
      h('div', { class: 'sk-loading__bar' }),
    )
  }
  /** Chữ trên nền màu nhấn: trắng hay đen tùy độ sáng, để khách chọn màu nào cũng đọc được */
  function applyContrast() {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(settings.accent.slice(i, i + 2), 16) / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    const light = 0.2126 * r + 0.7152 * g + 0.0722 * b
    root.parentElement.style.setProperty('--sk-on-accent', light > 0.179 ? '#000' : '#fff')
  }

  function render() {
    applyContrast()
    renderTop()
    renderBar()
    renderPanel()
  }
  cms4vr.on('ready', () => loading.classList.add('is-done'))
  cms4vr.on('sceneChange', render)
  cms4vr.on('localeChange', render)
  cms4vr.on('featuresChange', () => {
    features = cms4vr.getFeatures()
    render()
  })
  cms4vr.on('settingsChange', () => {
    settings = cms4vr.getSettings()
    if (!settings.show_map) mapOpen = false
    render()
    placeMap()
  })

  if (settings.show_loading) renderLoading()
  else loading.classList.add('is-done')
  render()
})()
