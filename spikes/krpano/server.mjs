// Server tĩnh cho spike. Mọi tên miền *.test trỏ về đây bằng --host-resolver-rules của Chrome
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { OUT, SPIKE } from './lib/paths.mjs'

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.xml': 'text/xml', '.jpg': 'image/jpeg', '.png': 'image/png' }
const ROOTS = [['/tiles/', join(OUT, 'tiles')], ['/viewer/', join(OUT, 'viewer')], ['/skins/', join(SPIKE, 'skins')]]

export function entryXml(skin) {
  if (!['classic', 'gold'].includes(skin)) skin = 'classic'
  return `<krpano>
	<include url="/tour.xml" />
	<include url="/skins/${skin}/skin.xml" />
	<action name="spike_startup" autorun="onstart">if(xml.scene === null, loadscene(get(scene[0].name), null, MERGE));</action>
</krpano>`
}

export function start(port = Number(process.env.PORT ?? 8777)) {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x')
    const send = (status, body, type = 'text/plain') => {
      res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body)
    }
    if (url.pathname === '/entry.xml') return send(200, entryXml(url.searchParams.get('skin')), 'text/xml')
    if (url.pathname === '/tour.xml') return send(200, await readFile(join(OUT, 'tour.xml')), 'text/xml')
    const hit = ROOTS.find(([prefix]) => url.pathname.startsWith(prefix))
    const base = hit ? hit[1] : join(SPIKE, 'web')
    const rel = hit ? url.pathname.slice(hit[0].length) : url.pathname.slice(1) || 'index.html'
    const file = normalize(join(base, rel))
    if (!file.startsWith(base + sep)) return send(403, 'forbidden')
    try { send(200, await readFile(file), TYPES[extname(file)] ?? 'application/octet-stream') } catch { send(404, 'not found') }
  })
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(server)))
}

if (process.argv[1]?.endsWith('server.mjs')) {
  await start()
  console.log(`http://localhost:${process.env.PORT ?? 8777}/?skin=classic`)
}
