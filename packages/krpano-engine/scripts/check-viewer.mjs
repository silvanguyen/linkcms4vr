// Nạp tour do engine sinh bằng KRPano thật và kiểm tra trong Chrome headless. Cần KRPANO_DIR (hoặc vendor/krpano ở thư mục
// gốc) và Google Chrome (CHROME_PATH). Không chạy trong CI vì CI không có KRPano.
//   pnpm --filter @cms4vr/krpano-engine build && pnpm --filter @cms4vr/krpano-engine check:viewer [thư mục lưu ảnh chụp]
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync, crc32 } from 'node:zlib'
import puppeteer from 'puppeteer-core'
import engine from '../dist/index.js'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const FIXTURES = join(ROOT, 'test/fixtures')
const common = execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).trim()
const KRPANO = process.env.KRPANO_DIR ?? join(dirname(resolve(ROOT, common)), 'vendor/krpano')
const shots = process.argv[2]
const json = (file) => JSON.parse(readFileSync(join(FIXTURES, file), 'utf8'))
const full = json('full-tour.json')
const attacks = json('attack-strings.json')

function png(size, [r, g, b], height = size) {
  const raw = Buffer.alloc((size * 3 + 1) * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < size; x++) {
      const line = x % 32 < 2 || y % 32 < 2
      raw.set(line ? [255, 255, 255] : [r, g, b], y * (size * 3 + 1) + 1 + x * 3)
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const size = Buffer.alloc(4)
    const crc = Buffer.alloc(4)
    size.writeUInt32BE(data.length)
    crc.writeUInt32BE(crc32(body))
    return Buffer.concat([size, body, crc])
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(size, 0)
  head.writeUInt32BE(height, 4)
  head.set([8, 2], 8)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ])
}
const TILE = png(512, [90, 120, 150])
const PREVIEW = png(64, [90, 120, 150], 384) // cubestrip 1:6 như makepano
const ICON = png(64, [212, 175, 55])
const examples = join(KRPANO, 'viewer/examples')
const PAGE = `<!doctype html><meta charset="utf-8"><style>body{margin:0}</style><div id="p" style="width:100vw;height:100vh"></div>
<script src="/viewer/krpano.js"></script><script>
window.calls = []; window.pwnedBy = []; window.pwned = (n) => pwnedBy.push(n)
window.cms4vr = { hotspot: (...args) => calls.push(args) }
embedpano({ target: 'p', xml: 'index.xml', passQueryParameters: false, consolelog: true, onready: (k) => { window.krpano = k } })</script>`

const TYPES = { '.js': 'text/javascript', '.xml': 'text/xml', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.png': 'image/png' }
const tours = new Map()
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  const send = (body, type) => res.writeHead(200, type ? { 'content-type': type } : {}).end(body)
  if (path === '/favicon.ico' || path === '/brand') return res.writeHead(200, { 'content-type': 'text/html' }).end()
  if (path.includes('..')) return res.writeHead(403).end()
  try {
    if (path.startsWith('/viewer/')) return send(await readFile(join(KRPANO, path)), TYPES[extname(path)])
    const [, tour, file = ''] = path.match(/^\/([\w-]+)\/(.*)$/) ?? []
    const files = tours.get(tour)
    if (!files) return res.writeHead(404).end()
    if (file === '') return send(PAGE, 'text/html')
    if (files.has(file)) return send(files.get(file), TYPES[extname(file)])
    if (file.endsWith('.mp4')) return send(await readFile(join(examples, 'inline-video-players/cats.mp4')), TYPES['.mp4'])
    if (file.endsWith('.mp3')) return send(await readFile(join(examples, 'directional3dsound/fx_loop.mp3')), TYPES['.mp3'])
    if (/^(media|assets)\/.*\.png$/.test(file)) return send(/icons|assets/.test(file) ? ICON : file.endsWith('preview.png') ? PREVIEW : TILE, 'image/png')
    res.writeHead(404).end()
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const origin = `http://127.0.0.1:${server.address().port}`
full.project.branding.href = `${origin}/brand?a=1&b=2`

const browser = await puppeteer.launch({
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows'],
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
})
const failures = []
const check = (tour, name, ok, detail) => {
  console.log(`${ok ? '✔' : '✖'} [${tour}] ${name}${ok || detail === undefined ? '' : `: ${JSON.stringify(detail)}`}`)
  if (!ok) failures.push(name)
}
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms))

async function open(tour, doc, skin) {
  const files = new Map(engine.buildTour(doc, { mode: 'publish' }).files.map((f) => [f.path, f.content]))
  files.set('skin/skin.xml', readFileSync(join(FIXTURES, `skins/${skin}.xml`), 'utf8'))
  tours.set(tour, files)
  const context = await browser.createBrowserContext()
  const page = await context.newPage()
  await page.setViewport({ width: 1100, height: 700 })
  const problems = []
  // Máy kiểm chạy HTTP; bản thật chạy HTTPS nên không có cảnh báo gyro này
  page.on('console', (m) => /error|warn|unknown|fail/i.test(m.text()) && !/HTTPS might be required/.test(m.text()) && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(String(e)))
  page.on('response', (r) => r.url().startsWith(origin) && r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`))
  await page.goto(`${origin}/${tour}/`)
  await page.waitForFunction('window.krpano && krpano.get("xml.scene")', { timeout: 15000 })
  await sleep(2500)
  return {
    page, context, problems,
    call: (code) => page.evaluate((c) => window.krpano.call(c), code),
    get: (path) => page.evaluate((p) => window.krpano.get(p), path),
    shot: () => shots && (mkdirSync(shots, { recursive: true }), page.screenshot({ path: join(shots, `${tour}.png`) })),
  }
}
const brand = (t) => t.page.evaluate(() => {
  const l = window.krpano.get('layer[cms_brand]')
  if (!l) return null
  const box = l.sprite?.getBoundingClientRect()
  const top = box && document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
  return { visible: l.visible, alpha: l.alpha, zorder: Number(l.zorder), loaded: l.loaded, x: box?.x, y: box?.y, h: box?.height,
    onTop: Boolean(top && (top === l.sprite || l.sprite.contains(top))) }
})
const brandOk = (b) => Boolean(b && b.visible && Number(b.alpha) === 1 && b.loaded && b.h === 32 && b.x > 900 && b.y >= 0 && b.y < 40 && b.onTop)

async function checkFull() {
  const t = await open('full', full, 'minimal')
  const [s1, s2] = full.scenes.map((s) => engine.sceneName(s.id))
  const h = (n) => engine.hotspotName(full.scenes.flatMap((s) => s.hotspots)[n].id)
  const click = (n) => t.call(`callwith(hotspot[${h(n)}], onclick)`)
  check('full', 'mở đúng scene đầu', (await t.get('xml.scene')) === s1)
  for (let i = 0; i < 6; i++) {
    const state = await t.page.evaluate((n) => {
      const x = window.krpano.get(`hotspot[${n}]`)
      return { loaded: x?.loaded, poly: x?.ispoly }
    }, h(i))
    check('full', `hotspot ${full.scenes[0].hotspots[i].type} đã nạp`, Boolean(state.loaded || state.poly), state)
  }
  await t.shot()
  const languages = []
  for (const code of ['vi', 'en', 'zh_tw']) {
    await t.call(`set(language, ${code})`)
    languages.push(await t.get(`scene[${s1}].title`))
  }
  check('full', 'đổi ngôn ngữ', languages.join('|') === 'Sảnh &#34;chính&#34;|Lobby|大廳', languages)
  await click(2)
  await click(3)
  await t.call(`callwith(hotspot[${h(1)}], onover)`)
  check('full', 'action chuyển cho runtime', JSON.stringify(await t.page.evaluate('calls')) ===
    JSON.stringify([[h(2)], [h(3)], [h(1), 'over']]), await t.page.evaluate('calls'))
  const playing = () => t.page.evaluate((n) => { const s = window.krpano.get(`sound[${n}]`); return Boolean(s && !s.paused) }, h(5))
  await click(5)
  // File phải tải xong mới phát, nên chờ trạng thái thay vì chờ thời gian cố định
  const until = async (ok) => { for (let i = 0; i < 100 && !(await ok()); i++) await sleep(50); return ok() }
  const on = await until(playing)
  await click(5)
  await sleep(200)
  check('full', 'audio bật rồi tắt', on && !(await playing()), { on, off: await playing() })
  await click(4)
  check('full', 'video chạy khi bấm', await until(async () => (await t.get(`hotspot[${h(4)}].ispaused`)) === false), await t.get(`hotspot[${h(4)}].ispaused`))
  const before = (await t.context.pages()).length
  await t.call('callwith(layer[cms_brand], onclick)')
  await sleep(700)
  const opened = (await t.context.pages()).at(-1)
  check('full', 'logo mở đúng trang nhà cung cấp', (await t.context.pages()).length === before + 1 &&
    opened.url() === full.project.branding.href, opened.url())
  await t.page.bringToFront()
  await click(0)
  await sleep(1500)
  const view = await t.page.evaluate(() => ['view.hlookat', 'view.vlookat', 'view.fov'].map((v) => Math.round(window.krpano.get(v))))
  check('full', 'loadScene kèm góc nhìn', (await t.get('xml.scene')) === s2 && view.join() === '90,-5,80', view)
  check('full', 'XML nâng cao của scene có hiệu lực', (await t.get('hotspot[admin_spot].loaded')) === true)
  check('full', 'bản đồ theo scene', (await t.get('layer[cms_map].spot.count')) === 2, await t.get('layer[cms_map].spot.count'))
  check('full', 'logo sau khi đổi scene', brandOk(await brand(t)), await brand(t))
  check('full', 'console không có cảnh báo', t.problems.length === 0, t.problems)
}

async function checkAttacks() {
  const doc = structuredClone(full)
  const id = (p, n) => `${p}-0000-4000-8000-${String(n).padStart(12, '0')}`
  const both = (s) => ({ vi: s, en: s })
  doc.advancedXml = '<data name="secret">SECRET</data>'
  const base = doc.scenes[2]
  doc.scenes = [doc.scenes[0], ...attacks.map((text, i) => ({
    ...base, id: id('5ce00001', i), name: both(text),
    hotspots: [{ id: id('a0000001', i), type: 'text', ath: 0, atv: 0, text: both(text), tooltip: both(text) }],
  }))]
  doc.scenes[0].hotspots = attacks.map((text, i) => ({ id: id('a0000002', i), type: 'text', ath: (i % 5) * 22 - 44,
    atv: Math.floor(i / 5) * 10 - 20, text: both(text), tooltip: both(text) }))
  const t = await open('attacks', doc, 'minimal')
  await t.shot()
  // Đọc lại bằng textfield thật: chữ hiện ra phải đúng nguyên văn
  const shown = await t.page.evaluate(async (names) => {
    const out = []
    for (const [scene, hotspot] of names) {
      const layer = window.krpano.actions.addlayer(`probe_${out.length}`)
      const tooltip = window.krpano.actions.addlayer(`tip_${out.length}`)
      layer.type = tooltip.type = 'text'
      layer.text = window.krpano.get(`scene[${scene}].title`)
      tooltip.text = window.krpano.get(`hotspot[${hotspot}].tooltip`)
      out.push([layer, tooltip])
    }
    await new Promise((ok) => setTimeout(ok, 500))
    return out.map((pair) => pair.map((l) => l.textlayer?.textContent))
  }, attacks.map((_, i) => [engine.sceneName(id('5ce00001', i)), engine.hotspotName(id('a0000002', i))]))
  attacks.forEach((text, i) => check('attacks', JSON.stringify(text), shown[i].every((s) => s === text), shown[i]))
  check('attacks', 'không chạy được mã', (await t.page.evaluate('pwnedBy.length + calls.length')) === 0)
  check('attacks', 'console không có cảnh báo', t.problems.length === 0, t.problems)
}

async function checkSkin(skin) {
  const t = await open(skin, full, skin)
  if (skin === 'hostile') {
    await sleep(1500)
    check(skin, 'logo tự khôi phục khi bị ẩn, dời, che', brandOk(await brand(t)), await brand(t))
    await t.call('removelayer(cms_brand)')
    await sleep(1800)
  } else {
    check(skin, 'console không có cảnh báo', t.problems.length === 0, t.problems)
  }
  await t.shot()
  check(skin, 'logo hiện trên cùng', brandOk(await brand(t)), await brand(t))
}

try {
  const runs = [checkFull, checkAttacks, () => checkSkin('modern'), () => checkSkin('luxury'), () => checkSkin('hostile')]
  await Promise.all(runs.map((run) => run().catch((e) => { failures.push(String(e)); console.log(`✖ ${e.stack}`) })))
} finally {
  await browser.close()
  server.close()
}
if (shots) writeFileSync(join(shots, 'full-tour.xml'), tours.get('full')?.get('tour.xml') ?? '')
console.log(failures.length ? `\n✖ ${failures.length} mục lỗi` : '\n✔ Tất cả đạt')
process.exit(failures.length ? 1 : 0)
