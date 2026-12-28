// Nạp XML ví dụ trong docs/examples/tour bằng KRPano thật. Chạy sau build.mjs
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import puppeteer from 'puppeteer-core'
import { KRPANO, OUT, SPIKE } from './lib/paths.mjs'
import { writePano } from './lib/pano.mjs'

const TOUR = join(SPIKE, '../../docs/examples/tour')
writePano(join(OUT, 'dot.png'), 64, [212, 175, 55])
const dot = readFileSync(join(OUT, 'dot.png'))
const page0 = `<!doctype html><meta charset="utf-8"><div id="p" style="width:100vw;height:100vh"></div>
<script src="viewer/krpano.js"></script><script>
window.clicked=[]; window.cms4vr={hotspot:(n)=>clicked.push(n)}
embedpano({target:'p',xml:'index.xml',passQueryParameters:false,consolelog:true,onready:(k)=>window.krpano=k})</script>`

const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname.slice(1))
  if (path.includes('..')) return res.writeHead(403).end()
  if (path === '') return res.writeHead(200, { 'content-type': 'text/html' }).end(page0)
  if (path.startsWith('assets/')) return res.end(dot)
  const file = path.startsWith('media/') ? join(OUT, 'tiles', path.slice(6))
    : path.startsWith('viewer/') ? join(KRPANO, path) : join(TOUR, path)
  try {
    const body = await readFile(file)
    const type = { '.js': 'text/javascript', '.xml': 'text/xml' }[extname(file)]
    res.writeHead(200, type ? { 'content-type': type } : {}).end(body)
  } catch { res.writeHead(404).end() }
})
await new Promise((ok) => server.listen(8778, '127.0.0.1', ok))

const browser = await puppeteer.launch({ headless: true,
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe' })
const page = await browser.newPage()
await page.setViewport({ width: 1100, height: 700 })
const logs = [], missing = []
page.on('console', (m) => logs.push(m.text()))
page.on('response', (r) => r.status() >= 400 && missing.push(new URL(r.url()).pathname))
const wait = () => new Promise((ok) => setTimeout(ok, 3000))
await page.goto('http://localhost:8778/')
await wait()
const read = () => page.evaluate(() => {
  const k = window.krpano
  const hs = []
  for (let i = 0; i < k.get('hotspot.count'); i++) hs.push({ name: k.get(`hotspot[${i}].name`).slice(-2), loaded: k.get(`hotspot[${i}].loaded`) })
  return { scene: k.get('xml.scene'), sceneTitle: k.get('scene[get(xml.scene)].title'), skinTitle: k.get('layer[skin_title].text'),
    hs, brand: k.get('layer[cms_brand].loaded'), language: k.get('language') }
})
const result = { vi: (await page.evaluate(() => window.krpano.call('set(language, vi)')), await read()) }
await page.screenshot({ path: join(OUT, 'shots/example-vi.png') })
await page.evaluate(() => window.krpano.call('set(language, en); callwith(hotspot[hs_a0000000000040008000000000000002], onclick)'))
result.en = await read()
await page.evaluate(() => window.krpano.call('callwith(hotspot[hs_a0000000000040008000000000000001], onclick)'))
await wait()
result.pool = await read()
console.log(JSON.stringify({ ...result, clicked: await page.evaluate(() => window.clicked), missing,
  problems: logs.filter((l) => /error|warn|unknown/i.test(l)) }, null, 1))
await browser.close()
server.close()
