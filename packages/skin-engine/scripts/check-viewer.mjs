// Chạy Minimal Clean với KRPano thật trong Chrome headless ở 3 kích thước màn hình. Cần KRPano và Chrome (CHROME_PATH), nên
// không nằm trong CI.   pnpm build && pnpm check:viewer [thư mục lưu ảnh chụp] [desktop|tablet|mobile|runtime|positions|custom]
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import puppeteer from 'puppeteer-core'
import engine from '../dist/index.js'
import { REPO, sampleTour, startDemo } from './demo-server.mjs'

const [, , shots, only] = process.argv
if (shots) mkdirSync(shots, { recursive: true })
const demo = await startDemo({ offlineMap: true })
const minimal = engine.readSkinDir(join(REPO, 'skins/minimal-clean'))
const IMAGE = '00000000-0000-4000-8000-000000000001'
const browser = await puppeteer.launch({
  headless: true,
  args: ['--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
})
const failures = []
const check = (where, name, ok, detail) => {
  console.log(`${ok ? '✔' : '✖'} [${where}] ${name}${ok || detail === undefined ? '' : `: ${JSON.stringify(detail)}`}`)
  if (!ok) failures.push(`[${where}] ${name}`)
}
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms))

async function open(key, viewport, options) {
  const tour = demo.add(key, { skin: minimal, ...options })
  const page = await (await browser.createBrowserContext()).newPage()
  await page.setViewport(viewport)
  const problems = []
  page.on('console', (m) => /error|warn|unknown|fail|skin/i.test(m.text()) && !/HTTPS might be required/.test(m.text()) && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(String(e)))
  page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`))
  await page.goto(tour.url)
  await page.waitForFunction(() => window.cms4vr?.getScene() && document.querySelector('.sk-loading.is-done'), { timeout: 20000 })
  await sleep(900)
  const until = (fn, ...args) => page.waitForFunction(fn, { timeout: 5000 }, ...args).then(() => true, () => false)
  const press = async (id) => {
    const selector = `.sk-bar [data-id="${id}"]`
    if (await page.$eval(selector, (b) => Boolean(b.offsetParent)).catch(() => false)) return page.click(selector)
    await page.click('.sk-bar [data-id="more"]')
    const index = await page.$$eval('.sk-panel .sk-item', (items, d) => items.findIndex((i) => i.querySelector('path').getAttribute('d') === d),
      await page.$eval(selector, (b) => b.querySelector('path').getAttribute('d')))
    await (await page.$$('.sk-panel .sk-item'))[index].click()
  }
  const shot = async (name) => { if (shots) await page.screenshot({ path: join(shots, `${key}-${name}.png`) }) }
  return { page, problems, tour, until, press, shot }
}

/** Các phần đang hiện phải nằm trong màn hình, không đè nhau, không che logo nhà cung cấp */
const layout = (page) => page.evaluate(() => {
  const visible = (e) => e && !e.hidden && getComputedStyle(e).display !== 'none'
  const box = (e) => { const { left, top, right, bottom } = e.getBoundingClientRect(); return { left, top, right, bottom } }
  const map = window.krpano.get('layer[cms_map]')
  const parts = { title: document.querySelector('.sk-top strong'), bar: document.querySelector('.sk-bar'), panel: document.querySelector('.sk-panel'), brand: window.krpano.get('layer[cms_brand]').sprite, map: map?.visible ? map.sprite : null }
  const boxes = Object.entries(parts).filter(([, e]) => visible(e)).map(([k, e]) => [k, box(e)])
  const bad = []
  for (const [k, b] of boxes) if (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1) bad.push(`${k} ngoài màn hình`)
  boxes.forEach(([k, a], i) => boxes.slice(i + 1).forEach(([l, b]) => {
    if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(`${k} đè ${l}`)
  }))
  return bad
})

async function checkSize(key, viewport) {
  const { page, problems, until, press, shot } = await open(key, viewport)
  const ok = async (name) => { const bad = await layout(page); check(key, `bố cục: ${name}`, bad.length === 0, bad) }
  const title = () => page.$eval('.sk-top strong', (e) => e.textContent)
  await shot('main')
  await ok('ban đầu')
  check(key, 'nút bấm đủ lớn', await page.$$eval('.sk-bar button', (b) => b.filter((x) => x.offsetParent).every((x) => x.offsetWidth >= 44 && x.offsetHeight >= 44)))

  await press('scenes')
  await ok('danh sách scene')
  await sleep(300)
  await shot('scenes')
  await (await page.$$('.sk-panel .sk-item'))[2].click()
  check(key, 'chọn scene từ danh sách', await until(() => document.querySelector('.sk-top strong').textContent === 'Vườn nhiệt đới'), await title())
  check(key, 'đánh dấu scene đang mở', (await page.$$eval('.sk-item', (e) => e.findIndex((x) => x.getAttribute('aria-current') === 'true'))) === 2)
  await page.keyboard.press('Escape')
  check(key, 'Esc đóng bảng và trả focus', await page.evaluate(() => document.querySelector('.sk-panel').hidden && document.activeElement.dataset.id === 'scenes'))
  await press('next')
  check(key, 'scene sau', await until(() => document.querySelector('.sk-top strong').textContent === 'Phòng Suite hướng biển'), await title())

  await press('map')
  await sleep(800)
  await ok('bản đồ')
  await shot('map')
  await press('map')
  check(key, 'tắt bản đồ', await page.evaluate(() => !window.krpano.get('layer[cms_map]').visible))

  await press('language')
  await (await page.$$('.sk-panel .sk-item'))[1].click()
  check(key, 'đổi ngôn ngữ', await until(() => document.querySelector('.sk-top strong').textContent === 'Ocean view suite' &&
    document.querySelector('[data-id=menu]').getAttribute('aria-label') === 'Menu' && window.krpano.get('language') === 'en' && document.documentElement.lang === 'en'))
  await page.keyboard.press('Escape')

  await press('menu')
  await (await page.$$('.sk-panel .sk-item'))[0].click()
  await (await page.$$('.sk-panel .sk-item'))[1].click()
  await ok('menu ba cấp')
  await shot('menu')
  check(key, 'menu mở tới cấp 3', await page.$$eval('.sk-panel .sk-item', (e) => e.filter((x) => x.offsetParent).map((x) => x.textContent).join()) ===
    'Explore,Outdoor,Pool,Garden,Spa,Ocean suite,Photo gallery,Contact')
  await page.evaluate(() => [...document.querySelectorAll('.sk-item')].find((e) => e.textContent === 'Ocean suite').click())
  await sleep(400)
  await shot('room')
  check(key, 'mở thông tin phòng', await page.$eval('dialog[open]', (d) => /48 m²/.test(d.textContent) && /3,500,000/.test(d.textContent)))
  await page.evaluate(() => [...document.querySelectorAll('dialog button')].find((b) => b.textContent === 'Book now').click())
  check(key, 'từ phòng sang form', await page.$eval('dialog[open]', (d) => d.classList.contains('cms-dialog--form')))
  await page.keyboard.press('Escape')
  check(key, 'Esc đóng hộp thoại', await until(() => !document.querySelector('dialog')))

  for (const [id, name] of [['info', 'thông tin'], ['share', 'chia sẻ']]) {
    await press(id)
    await ok(name)
    if (id === 'share') check(key, 'link chia sẻ bỏ query', await page.$eval('.sk-panel input', (i, url) => i.value === url, page.url().split('?')[0]))
    await page.keyboard.press('Escape')
  }
  const fov = () => page.evaluate(() => Number(window.krpano.get('view.fov')))
  const before = await fov()
  await press('zoomIn')
  await sleep(600)
  check(key, 'phóng to', (await fov()) < before - 5, [before, await fov()])
  check(key, 'console không có cảnh báo', problems.length === 0, problems)
}

async function checkRuntime() {
  const { page, problems, until, shot } = await open('runtime', { width: 1280, height: 800 })
  const hotspot = (n) => `hotspot[hs_a000000000004000800000000000000${n}]`
  // Dòng đầu tới hồ bơi: rê chuột thật để thử tooltip
  const at = await page.evaluate((p) => { const { ath, atv } = window.krpano.get(p); return window.krpano.actions.spheretoscreen(ath, atv) }, hotspot(1))
  await page.mouse.move(at.x, at.y)
  check('runtime', 'tooltip hiện đúng nguyên văn', await until(() => { const t = document.querySelector('.cms-tooltip'); return !t.hidden && t.textContent === 'Ra "hồ bơi" <ngoài trời>' }),
    await page.$eval('.cms-tooltip', (t) => [t.hidden, t.textContent]))
  await shot('tooltip')
  await page.mouse.move(5, 400)
  check('runtime', 'tooltip ẩn khi rời', await until(() => document.querySelector('.cms-tooltip').hidden))
  const oy = () => page.evaluate((p) => Number(window.krpano.get(p).oy), hotspot(3))
  const samples = []
  for (let i = 0; i < 6; i++) { samples.push(await oy()); await sleep(130) }
  check('runtime', 'hotspot chuyển động', new Set(samples).size > 2, samples)

  await page.evaluate((p) => window.krpano.call(`callwith(${p}, onclick)`), hotspot(2))
  check('runtime', 'hotspot mở bảng thông tin, HTML đã lọc', await page.$eval('dialog[open] .cms-richtext', (d) => d.innerHTML === '<p>Phục vụ <b>24/7</b></p><a>x</a>'),
    await page.$eval('dialog[open] .cms-richtext', (d) => d.innerHTML))
  await page.keyboard.press('Escape')
  await page.evaluate((p) => window.krpano.call(`callwith(${p}, onclick)`), hotspot(3))
  await page.keyboard.press('ArrowRight')
  await sleep(300)
  await shot('gallery')
  check('runtime', 'gallery chuyển ảnh bằng phím', await page.$eval('.cms-gallery__caption', (c) => c.textContent.startsWith('2/3')))
  await page.keyboard.press('Escape')
  check('runtime', 'không chạy mã trong nội dung', (await page.evaluate(() => window.pwned)) === undefined)

  // Chỉ dùng bàn phím: Tab tới thanh điều khiển, mũi tên, Enter
  await page.focus('.sk-bar button')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  check('runtime', 'chọn scene chỉ bằng bàn phím', await until(() => document.querySelector('.sk-top strong').textContent === 'Hồ bơi vô cực'))

  await page.evaluate(() => {
    const next = { ...window.cms4vr.getSettings(), accent: '#FF0000', control_position: 'top', show_zoom: false }
    window.controller.updateSettings(next, ':root { --skin-accent: #FF0000 }')
  })
  check('runtime', 'không còn nút VR mặc định của KRPano', await page.evaluate(() => !window.krpano.get('layer[webvr_enterbutton].visible')))
  if (await until(() => window.cms4vr.getFeatures().webvr)) {
    await page.evaluate(() => window.cms4vr.enterVr())
    check('runtime', 'vào VR thì ẩn lớp DOM', await until(() => document.querySelector('.cms-root').hidden))
    await page.evaluate(() => window.krpano.call('webvr.exitVR()'))
    check('runtime', 'thoát VR thì hiện lại', await until(() => !document.querySelector('.cms-root').hidden))
  }
  check('runtime', 'đổi tham số không nạp lại trang', await page.evaluate(() => {
    const bar = document.querySelector('.sk-bar').getBoundingClientRect()
    return bar.top < 100 && !document.querySelector('[data-id=zoomIn]') && getComputedStyle(document.querySelector('.sk-bar [aria-expanded=true]')).backgroundColor === 'rgb(255, 0, 0)'
  }))
  check('runtime', 'console không có cảnh báo', problems.length === 0, problems)
}

/** Mỗi vị trí thanh điều khiển × góc logo × kích thước màn hình */
async function checkPositions() {
  const page = await (await browser.createBrowserContext()).newPage()
  const bad = []
  for (const brand of ['top-left', 'top-right', 'bottom-left', 'bottom-right']) {
    const doc = sampleTour()
    doc.project.branding.position = brand
    const key = `brand-${brand}`
    const { url } = demo.add(key, { skin: minimal, doc })
    await page.setViewport({ width: 1280, height: 800 })
    await page.goto(url)
    await page.waitForFunction(() => window.cms4vr?.getScene() && document.querySelector('.sk-loading.is-done') && document.querySelector('.cms-root').dataset.brand)
    for (const control_position of ['bottom', 'bottom-left', 'bottom-right', 'top']) {
      for (const panel_side of ['left', 'right']) {
        await page.evaluate((next) => window.controller.updateSettings({ ...window.cms4vr.getSettings(), ...next }, ''), { control_position, panel_side })
        for (const [width, height] of [[1280, 800], [820, 1180], [390, 844]]) {
          await page.setViewport({ width, height })
          await page.evaluate(() => {
            if (document.querySelector('.sk-panel').hidden) document.querySelector('[data-id=scenes]').click()
          })
          await sleep(120)
          const found = await layout(page)
          if (found.length) bad.push([brand, control_position, panel_side, width, found])
        }
      }
    }
  }
  check('vị trí', '96 tổ hợp vị trí, logo, kích thước không đè nhau', bad.length === 0, bad)
}

async function checkCustom() {
  // Nghiệm thu: clone rồi đổi màu, logo, vị trí; dữ liệu tour giữ nguyên
  const clone = engine.withIdentity(minimal, { slug: 'my-hotel', name: 'My Hotel' })
  engine.validateSkin(clone)
  const params = { accent: '#F59E0B', surface: '#1F2937', text_color: '#F9FAFB', logo: IMAGE, watermark: IMAGE, control_position: 'bottom-left', font: 'serif', radius: 4 }
  const { page, problems, tour, shot, press } = await open('custom', { width: 1280, height: 800 }, { skin: clone, params })
  await press('scenes')
  await sleep(300)
  await shot('main')
  const state = await page.evaluate(() => {
    const bar = document.querySelector('.sk-bar')
    return { left: bar.getBoundingClientRect().left, background: getComputedStyle(bar).backgroundColor, logo: document.querySelector('.sk-top img').naturalWidth > 0,
      watermark: getComputedStyle(document.querySelector('.sk-watermark')).opacity, xml: window.krpano.get('skin_settings.accent') }
  })
  check('custom', 'màu, logo, vị trí theo tham số', state.left === 16 && state.background === 'rgb(31, 41, 55)' && state.logo && state.watermark === '0.4' && /f59e0b/i.test(state.xml), state)
  const other = demo.add('starter', { skin: engine.starterSkin({ slug: 'starter', name: 'Starter' }) })
  const same = ['tour.xml', 'data.json', 'index.xml', 'branding.xml'].every((f) => tour.files.get(f) === other.files.get(f))
  check('custom', 'đổi skin không đổi dữ liệu tour', same)
  await page.goto(other.url)
  check('starter', 'skin khởi đầu chạy được', await page.waitForFunction(() => document.querySelector('.skin-title')?.textContent === 'Sảnh đón', { timeout: 15000 }).then(() => true, () => false))
  check('custom', 'console không có cảnh báo', problems.length === 0, problems)

  // Radar riêng khi tour không có bản đồ
  const doc = sampleTour()
  doc.plugins.map = { provider: 'none' }
  const radar = await open('radar', { width: 1280, height: 800 }, { doc })
  await radar.shot('main')
  const cone = await radar.page.evaluate(() => ({ visible: window.krpano.get('layer[skin_radar].visible'), loaded: window.krpano.get('layer[skin_radar_cone].loaded'), map: Boolean(document.querySelector('[data-id=map]')) }))
  check('radar', 'radar trong canvas, không có nút bản đồ', cone.visible && cone.loaded && !cone.map, cone)
  check('radar', 'console không có cảnh báo', radar.problems.length === 0, radar.problems)
}

try {
  const all = {
    desktop: () => checkSize('desktop', { width: 1440, height: 900 }),
    tablet: () => checkSize('tablet', { width: 820, height: 1180, hasTouch: true }),
    mobile: () => checkSize('mobile', { width: 390, height: 844, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }),
    runtime: checkRuntime,
    positions: checkPositions,
    custom: checkCustom,
  }
  const runs = only ? [all[only]] : Object.values(all)
  await Promise.all(runs.map((run) => run().catch((e) => { failures.push(String(e)); console.log(`✖ ${e.stack}`) })))
} finally {
  await browser.close()
  demo.close()
}
console.log(failures.length ? `\n✖ ${failures.length} mục lỗi` : '\n✔ Tất cả đạt')
process.exit(failures.length ? 1 : 0)
