// makepano + protect + encrypt. Kết quả nằm trong .out/ (không commit)
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { KRPANO, OUT, TOOLS } from './lib/paths.mjs'
import { writePano } from './lib/pano.mjs'

const WIDTH = Number(process.env.PANO_WIDTH ?? 8192)
rmSync(OUT, { recursive: true, force: true })
mkdirSync(join(OUT, 'src'), { recursive: true })
mkdirSync(join(OUT, 'viewer'), { recursive: true })

const size = (p) => statSync(p).isDirectory()
  ? readdirSync(p).reduce((n, f) => n + size(join(p, f)), 0) : statSync(p).size
const count = (p) => statSync(p).isDirectory()
  ? readdirSync(p).reduce((n, f) => n + count(join(p, f)), 0) : 1
const report = { width: WIDTH, scenes: [] }

for (const [name, color] of [['lobby', [180, 120, 80]], ['pool', [60, 130, 190]]]) {
  const src = join(OUT, 'src', `${name}.png`)
  writePano(src, WIDTH, color)
  const args = ['makepano', `-config=${join(KRPANO, 'templates/vtour-multires.config')}`, src,
    `-outputpath=${join(OUT, 'makepano', name)}`, `-tilepath=${join(OUT, 'tiles', name)}/[c/]l%Al/%Av/l%Al[_c]_%Av_%Ah.%EXT%`,
    `-previewpath=${join(OUT, 'tiles', name)}/preview.%EXT%`, `-thumbpath=${join(OUT, 'tiles', name)}/thumb.%EXT%`,
    '-html=false', '-askforxmloverwrite=false']
  const t = Date.now()
  execFileSync(TOOLS, args, { stdio: 'pipe' })
  report.scenes.push({ name, seconds: (Date.now() - t) / 1000, sourceBytes: size(src),
    tileBytes: size(join(OUT, 'tiles', name)), files: count(join(OUT, 'tiles', name)) })
}

// Các biến thể viewer để thử protect. Demo (-demo) vì chưa đăng ký license
// Bản -demo bỏ qua mọi giới hạn, nên phải thử không có -demo. File trong .out/ không được commit
const variants = {
  domain: ['-domain=allowed.test'],
  full: ['-domain=allowed.test', '-nolu', '-noex', '-noep'],
  noee: ['-domain=allowed.test', '-noee'],
  nojs: ['-domain=allowed.test', '-nojs'],
  pxml: ['-domain=allowed.test', '-pxml'],
  local: ['-domain=allowed.test', '-domain=localhost'],
  demo: ['-domain=allowed.test', '-demo'],
}
report.protect = {}
for (const [name, flags] of Object.entries(variants)) {
  const r = spawnSync(TOOLS, ['protect', `-o=${join(OUT, 'viewer', `${name}.js`)}`, ...flags], { encoding: 'utf8' })
  report.protect[name] = { flags, exit: r.status, output: (r.stdout + r.stderr).trim() }
}
copyFileSync(join(KRPANO, 'viewer/krpano.js'), join(OUT, 'viewer/plain.js'))

// tour.xml = khung viết tay + phần <image> do makepano sinh ra
let tour = readFileSync(join(import.meta.dirname, 'web/tour.xml'), 'utf8')
for (const { name } of report.scenes) {
  const xml = readFileSync(join(OUT, 'makepano', name, 'tour.xml'), 'utf8')
  const image = xml.match(/<image[\s\S]*?<\/image>/)[0].replaceAll('../../tiles/', '/tiles/')
  tour = tour.replace(`IMAGE_${name.toUpperCase()}`, image)
}
writeFileSync(join(OUT, 'tour.xml'), tour)

report.encrypt = {}
for (const [name, flags] of [['public', ['-p']], ['private', []]]) {
  const r = spawnSync(TOOLS, ['encrypt', ...flags, `-in=${join(OUT, 'tour.xml')}`,
    `-out=${join(OUT, `tour.${name}.xml`)}`], { encoding: 'utf8' })
  report.encrypt[name] = { exit: r.status, output: (r.stdout + r.stderr).trim() }
}
writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
