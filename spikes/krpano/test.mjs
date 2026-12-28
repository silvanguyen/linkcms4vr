// Kiểm chứng spike bằng Chrome thật (headless). Chạy sau build.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import puppeteer from 'puppeteer-core'
import { OUT } from './lib/paths.mjs'
import { start } from './server.mjs'

const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const PORT = 8777
const server = await start(PORT)
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
  args: ['--host-resolver-rules=MAP *.test 127.0.0.1', '--use-angle=default', '--enable-gpu', '--ignore-gpu-blocklist'] })
const results = {}
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms))
mkdirSync(join(OUT, 'shots'), { recursive: true })

async function open(url) {
  const page = await browser.newPage()
  await page.setViewport({ width: 1100, height: 700 })
  const messages = []
  page.on('console', (m) => messages.push(m.text()))
  page.on('pageerror', (e) => messages.push(`pageerror: ${e.message}`))
  await page.goto(url)
  await sleep(3000)
  return { page, messages }
}
const state = (frame) => frame.evaluate(() => {
  const k = window.krpano
  return { ready: !!window.spike?.ready, status: document.getElementById('status')?.textContent,
    scene: k?.get('xml.scene') ?? null, skin: k?.get('skin_settings.skin_name') ?? null,
    hotspots: k?.get('hotspot.count') ?? null, text: document.body.innerText.slice(0, 300) }
})

// 1. Hai scene, hotspot động, kéo thả, đổi skin
{
  const { page, messages } = await open(`http://localhost:${PORT}/?skin=classic`)
  results.initial = await state(page)
  await page.screenshot({ path: join(OUT, 'shots/classic.png') })

  const name = await page.evaluate(() => window.spike.addHotspot())
  await sleep(500)
  const where = () => page.evaluate((n) => {
    const k = window.krpano, h = k.get(`hotspot[${n}]`), p = k.spheretoscreen(h.ath, h.atv)
    const box = document.getElementById('pano').getBoundingClientRect()
    return { ath: h.ath, atv: h.atv, x: p.x + box.left, y: p.y + box.top,
      hlookat: k.get('view.hlookat'), vlookat: k.get('view.vlookat') }
  }, name)
  const before = await where()
  const target = { x: before.x + 250, y: before.y + 120 }
  await page.mouse.move(before.x + 4, before.y + 3)
  await sleep(100)
  await page.mouse.down()
  await page.mouse.move(target.x + 4, target.y + 3, { steps: 40 })
  await sleep(200)
  await page.mouse.up()
  const after = await where()
  results.drag = { before, after, errorPx: Math.hypot(after.x - target.x, after.y - target.y),
    viewMoved: Math.abs(after.hlookat - before.hlookat) + Math.abs(after.vlookat - before.vlookat) }

  // Hiệu năng: chi phí mỗi lần cập nhật và fps khi có 200 hotspot
  results.perf = await page.evaluate(async (n) => {
    const k = window.krpano
    for (let i = 0; i < 200; i++) window.spike.addHotspot()
    const t = performance.now()
    for (let i = 0; i < 2000; i++) { const a = k.screentosphere(300 + (i % 200), 250); k.set(`hotspot[${n}].ath`, a.x) }
    const perUpdateMs = (performance.now() - t) / 2000
    let frames = 0
    await new Promise((ok) => {
      const s = performance.now()
      const tick = () => {
        const a = k.screentosphere(200 + (frames % 400), 250)
        const h = k.get(`hotspot[${n}]`); h.ath = a.x; h.atv = a.y
        frames++
        performance.now() - s < 2000 ? requestAnimationFrame(tick) : ok()
      }
      requestAnimationFrame(tick)
    })
    const gl = document.createElement('canvas').getContext('webgl')
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return { hotspots: k.get('hotspot.count'), perUpdateMs, fps: frames / 2,
      renderer: info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL) }
  }, name)

  await page.click('#scene_pool'); await sleep(1500)
  results.scenePool = await state(page)
  await page.click('#skin'); await sleep(1500)
  results.skinSwitch = await state(page)
  results.skinSwitch.layers = await page.evaluate(() => window.krpano.get('layer[skin_title].text'))
  await page.screenshot({ path: join(OUT, 'shots/gold.png') })
  results.messages = messages.filter((m) => /error|warn/i.test(m))
  await page.close()
}

// 2. XML nạp từ chuỗi
{
  const { page, messages } = await open(`http://localhost:${PORT}/?skin=gold&xml=string`)
  results.fromString = { ...(await state(page)), messages: messages.filter((m) => /error/i.test(m)) }
  await page.close()
}

// 3. protect: viewer x domain
results.protect = {}
for (const viewer of ['domain', 'full', 'noee', 'nojs', 'pxml', 'local', 'demo']) {
  for (const host of ['allowed.test', 'sub.allowed.test', 'www.allowed.test', 'other.test', 'localhost', '127.0.0.1']) {
    const { page, messages } = await open(`http://${host}:${PORT}/?viewer=${viewer}`)
    const s = await state(page)
    results.protect[`${viewer} @ ${host}`] = { ready: s.ready, scene: s.scene, text: s.text,
      messages: messages.filter((m) => /error|domain|protect/i.test(m)).slice(0, 3) }
    await page.close()
  }
}

// 4. iframe: trang ngoài (other.test) nhúng viewer trên allowed.test
results.iframe = {}
for (const viewer of ['domain', 'full', 'noee', 'nojs']) {
  writeFileSync(join(OUT, 'viewer/embed.html'),
    `<iframe src="http://allowed.test:${PORT}/?viewer=${viewer}" style="width:900px;height:600px"></iframe>`)
  const { page } = await open(`http://other.test:${PORT}/viewer/embed.html`)
  const frame = page.frames().find((f) => f.url().includes('viewer='))
  const s = await state(frame)
  results.iframe[viewer] = { ready: s.ready, scene: s.scene, text: s.text }
  await page.close()
}

// 5. encrypt: thay tour.xml bằng bản mã hóa
results.encrypted = {}
for (const [viewer, kind] of [['plain', 'public'], ['domain', 'public'], ['domain', 'private'], ['pxml', 'private'], ['pxml', 'public']]) {
  const page = await browser.newPage()
  await page.setRequestInterception(true)
  const { readFileSync } = await import('node:fs')
  page.on('request', (r) => new URL(r.url()).pathname === '/tour.xml'
    ? r.respond({ contentType: 'text/xml', body: readFileSync(join(OUT, `tour.${kind}.xml`)) }) : r.continue())
  await page.goto(`http://allowed.test:${PORT}/?viewer=${viewer}`)
  await sleep(3000)
  const s = await state(page)
  results.encrypted[`${viewer} + ${kind}`] = { ready: s.ready, scene: s.scene, text: s.text }
  await page.close()
}

writeFileSync(join(OUT, 'results.json'), JSON.stringify(results, null, 2))
const { protect, ...rest } = results
console.log(JSON.stringify({ ...rest, messages: rest.messages, protect: Object.fromEntries(Object.entries(protect)
  .map(([k, v]) => [k, v.ready ? `ready ${v.scene}` : v.text])) }))
await browser.close()
server.close()
