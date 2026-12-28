// Tour mẫu tĩnh cho skin: ảnh panorama vẽ bằng mã, KRPano thật, không cần database hay API.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { crc32, deflateSync } from 'node:zlib'
import krpanoEngine from '@cms4vr/krpano-engine'
import engine from '../dist/index.js'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
export const REPO = resolve(ROOT, '../..')
const common = execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).trim()
const KRPANO = process.env.KRPANO_DIR || join(dirname(resolve(ROOT, common)), 'vendor/krpano')
if (!existsSync(join(KRPANO, 'viewer/krpano.js'))) throw new Error(`Không thấy KRPano ở ${KRPANO}. Đặt biến KRPANO_DIR.`)

function png(width, height, pixel) {
  const raw = Buffer.alloc((width * 3 + 1) * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) raw.set(pixel(x / width, y / height), y * (width * 3 + 1) + 1 + x * 3)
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
  head.writeUInt32BE(width, 0)
  head.writeUInt32BE(height, 4)
  head.set([8, 2], 8)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 3 })), chunk('IEND', Buffer.alloc(0)),
  ])
}

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))
/** Trời, dãy nhà ở đường chân trời, sàn kẻ ô */
const landscape = ([sky, horizon, ground, wall]) => (u, v) => {
  const block = Math.floor(u * 24)
  const roof = 0.5 - 0.03 - (((block * 7) % 5) / 5) * 0.09
  if (v < 0.5) {
    if (v < roof) return mix(sky, horizon, (v / 0.5) ** 2)
    const window = (u * 24 * 4) % 1 > 0.35 && (v * 60) % 1 > 0.4
    return mix(wall, window ? [255, 244, 200] : [0, 0, 0], window ? 0.6 : 0.1 * (block % 3))
  }
  const distance = 1.6 / Math.tan((v - 0.5) * Math.PI)
  const x = Math.floor(Math.sin(u * 2 * Math.PI) * distance)
  const y = Math.floor(Math.cos(u * 2 * Math.PI) * distance)
  return mix(ground, (x + y) % 2 ? [255, 255, 255] : [0, 0, 0], distance > 14 ? 0.05 : 0.12)
}
const SCENES = [
  ['lobby', 'Sảnh đón', 'Lobby', [[64, 118, 190], [214, 232, 245], [168, 148, 120], [196, 176, 150]]],
  ['pool', 'Hồ bơi vô cực', 'Infinity pool', [[36, 124, 186], [190, 230, 240], [72, 168, 184], [226, 220, 206]]],
  ['garden', 'Vườn nhiệt đới', 'Tropical garden', [[92, 150, 196], [226, 238, 226], [96, 142, 84], [150, 120, 92]]],
  ['suite', 'Phòng Suite hướng biển', 'Ocean view suite', [[240, 168, 120], [252, 226, 190], [142, 104, 82], [120, 90, 84]]],
  ['spa', 'Spa', 'Spa', [[28, 34, 66], [116, 92, 132], [70, 64, 82], [70, 62, 88]]],
]
const id = (prefix, n) => `${prefix}-0000-4000-8000-${String(n).padStart(12, '0')}`
const ls = (vi, en) => ({ vi, en })
const sceneId = (n) => id('5ce00000', n)
export const ROOM_ID = id('b0000000', 1)

const load = (n) => ({ type: 'loadScene', sceneId: sceneId(n) })
const photos = [1, 2, 3].map((i) => ({ type: 'image', url: `media/${SCENES[i][0]}/thumb.png`, alt: ls(SCENES[i][1], SCENES[i][2]) }))
const node = (n, vi, en, action, children = []) => ({ id: id('3e000000', n), label: ls(vi, en), action, children })

/** TourDocument mẫu, đủ loại nội dung mà skin phải hiển thị */
export function sampleTour() {
  const base = JSON.parse(readFileSync(join(REPO, 'docs/examples/tour-document.json'), 'utf8'))
  return {
    ...base,
    project: { ...base.project, title: ls('Khu nghỉ Sunrise', 'Sunrise Resort'), startSceneId: sceneId(0),
      description: ls('Khu nghỉ dưỡng bên biển với 120 phòng, hồ bơi vô cực và vườn nhiệt đới.', 'A seaside resort with 120 rooms, an infinity pool and a tropical garden.'),
      branding: { logoUrl: 'assets/brand.png', href: 'https://example.com', position: 'top-right' } },
    scenes: SCENES.map(([key, vi, en], i) => ({
      id: sceneId(i), name: ls(vi, en), categoryIds: [], thumbUrl: `media/${key}/thumb.png`,
      image: { type: 'sphere', url: `media/${key}/pano.png` },
      view: { hlookat: i * 40, vlookat: 0, fov: 100, fovmin: 50, fovmax: 130 },
      mapPosition: { lat: 12.2451 + i * 0.0004, lng: 109.1943 + (i % 2) * 0.0006, heading: 0 },
      hotspots: i === 0
        ? [
            { id: id('a0000000', 1), type: 'image', ath: 0, atv: 5, tooltip: ls('Ra "hồ bơi" <ngoài trời>', 'To the "outdoor" pool'), animation: 'pulse', hoverScale: 1.3, action: load(1) },
            { id: id('a0000000', 2), type: 'text', ath: -28, atv: 0, text: ls('Lễ tân 24h', 'Reception 24h'), action: { type: 'openInfo', title: ls('Lễ tân', 'Reception'), body: ls('<p>Phục vụ <b>24/7</b></p><img src=x onerror="window.pwned=1"><a href="javascript:window.pwned=1">x</a>', '<p>Open <b>24/7</b></p>') } },
            { id: id('a0000000', 3), type: 'image', ath: 28, atv: 6, tooltip: ls('Ảnh khu nghỉ', 'Photos'), animation: 'bounce', action: { type: 'openGallery', items: photos } },
          ]
        : [{ id: id('a0000001', i), type: 'image', ath: i * 40, atv: 8, tooltip: ls('Về sảnh', 'Back to lobby'), action: load(0) }],
    })),
    menu: [
      node(1, 'Tham quan', 'Explore', null, [
        node(2, 'Ngoài trời', 'Outdoor', null, [node(3, 'Hồ bơi', 'Pool', load(1)), node(4, 'Vườn', 'Garden', load(2))]),
        node(5, 'Spa', 'Spa', load(4)),
      ]),
      node(6, 'Phòng Suite', 'Ocean suite', { type: 'openRoom', roomId: ROOM_ID }),
      node(7, 'Thư viện ảnh', 'Photo gallery', { type: 'openGallery', items: photos }),
      node(8, 'Liên hệ', 'Contact', { type: 'openForm', form: 'contact' }),
    ],
    rooms: [{
      id: ROOM_ID, kind: 'ROOM', name: ls('Phòng Suite hướng biển', 'Ocean view suite'), description: ls('<p>Ban công riêng nhìn ra biển.</p>', '<p>Private balcony facing the sea.</p>'),
      price: { amount: 3500000, currency: 'VND', unit: 'NIGHT' }, areaM2: 48, capacity: 3, features: [ls('Bồn tắm', 'Bathtub'), ls('Ăn sáng', 'Breakfast')], gallery: photos,
    }],
    plugins: { gyro: true, webvr: true, radar: true, map: { provider: 'openstreetmap' } },
  }
}

const LOGO = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 48"><circle cx="24" cy="24" r="18" fill="#f59e0b"/><path d="M4 32h40v12H4z" fill="#0f766e"/><text x="52" y="32" font-family="sans-serif" font-size="22" font-weight="700" fill="#0f766e">Sunrise</text></svg>')
const BRAND = png(192, 64, (u, v) => (u < 0.03 || u > 0.97 || v < 0.08 || v > 0.92 ? [255, 255, 255] : u < 0.34 ? [37, 99, 235] : [17, 24, 39]))
const DOT = png(64, 64, (u, v) => (Math.hypot(u - 0.5, v - 0.5) > 0.3 ? [255, 255, 255] : [37, 99, 235]))
const MAP_TILE = png(256, 256, (u, v) => (u < 0.02 || v < 0.02 ? [255, 255, 255] : [214, 226, 208]))
const images = new Map()
const sceneImage = (key, thumb) => {
  const name = `${key}/${thumb}`
  const colors = SCENES.find((s) => s[0] === key)?.[3]
  if (!colors) return undefined
  if (!images.has(name)) images.set(name, thumb ? png(360, 240, (u, v) => landscape(colors)(0.4 + u * 0.2, 0.3 + v * 0.4)) : png(1536, 768, landscape(colors)))
  return images.get(name)
}

/** Trang tour tối thiểu; M05 và M09 dùng cùng cách khởi động */
const PAGE = `<!doctype html>
<html lang="vi">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Tour mẫu</title>
<link rel="stylesheet" href="runtime/cms4vr.css">
<link rel="stylesheet" href="skin/settings.css">
<link rel="stylesheet" href="skin/skin.css">
<style>html, body, #tour { height: 100%; margin: 0 }</style>
<div id="tour"></div>
<script src="/viewer/krpano.js"></script>
<script src="runtime/cms4vr.js"></script>
<script type="module">
  const json = (url) => fetch(url).then((r) => r.json())
  const [data, settings] = await Promise.all([json('data.json'), json('skin/settings.json')])
  window.controller = cms4vrStart({
    container: document.getElementById('tour'), embed: embedpano, data, settings, skinScript: 'skin/skin.js',
    onKrpano: (krpano) => { window.krpano = krpano },
  })
</script>
</html>`

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.xml': 'text/xml', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml',
}

export async function startDemo({ port = 0, offlineMap = false } = {}) {
  const tours = new Map()
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    const send = (body, type) => res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(body)
    if (path.includes('..')) return res.writeHead(403).end()
    if (path === '/favicon.ico') return res.writeHead(204).end()
    if (path === '/') return send(`<!doctype html><meta charset="utf-8"><title>Skin</title><h1>Tour mẫu</h1><ul>${[...tours].map(([key, t]) => `<li><a href="/${key}/">${t.label}</a>`).join('')}</ul>`, 'text/html')
    if (path === '/tile.png') return send(MAP_TILE, 'image/png')
    if (path.startsWith('/viewer/')) {
      const body = await readFile(join(KRPANO, path)).catch(() => null)
      return body ? send(body, TYPES[extname(path)] ?? 'application/octet-stream') : res.writeHead(404).end()
    }
    const [, key, file] = path.match(/^\/([\w-]+)\/(.*)$/) ?? []
    const tour = tours.get(key)
    const [, scene, kind] = file?.match(/^media\/(\w+)\/(pano|thumb)\.png$/) ?? []
    const body = !tour ? undefined
      : file === '' ? PAGE
      : tour.files.get(file) ?? (scene ? sceneImage(scene, kind === 'thumb') : { 'media/logo.svg': LOGO, 'assets/brand.png': BRAND, 'assets/hotspot.png': DOT }[file])
    if (body === undefined) return res.writeHead(404).end()
    return send(body, TYPES[extname(file) || '.html'] ?? 'application/octet-stream')
  })
  await new Promise((ok) => server.listen(port, '127.0.0.1', ok))
  const origin = `http://127.0.0.1:${server.address().port}`
  return {
    origin,
    close: () => server.close(),
    /** Ghép tour với skin đúng như lúc publish. Media id nào cũng cho ra logo mẫu. */
    add(key, { label = key, skin, params = {}, doc = sampleTour() }) {
      const { files, issues } = krpanoEngine.buildTour(doc, { mode: 'publish' })
      if (issues.length) throw new Error(JSON.stringify(issues))
      const resolved = engine.resolveSkin(skin, params, { resolveImage: () => 'media/logo.svg' })
      const all = new Map([...files, ...resolved.files, ...engine.runtimeFiles()].map((f) => [f.path, f.content]))
      if (offlineMap) all.set('tour.xml', all.get('tour.xml').replace('</krpano>', `<krpanomaps_tileprovider name="openstreetmaps" tileurl="${origin}/tile.png" /></krpano>`))
      tours.set(key, { label, files: all })
      return { url: `${origin}/${key}/`, files: all }
    },
  }
}
