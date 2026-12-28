#!/usr/bin/env node
// Quản lý tiến độ module. Trạng thái nằm trong frontmatter docs/plan/Mxx-*.md trên nhánh main;
// PROGRESS.md được sinh ra từ đó. Không cần cài gói nào.
//   node scripts/module.mjs status | start 02 | review 02 | finish 02
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const git = (args, cwd = ROOT) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const die = (msg) => { console.error(`✖ ${msg}`); process.exit(1) }
process.on('uncaughtException', (e) => die((e.stderr || e.message || String(e)).trim()))

// Thư mục gốc là worktree chính, kể cả khi lệnh được gọi từ trong .worktrees/
let ROOT = process.cwd()
ROOT = dirname(resolve(ROOT, git(['rev-parse', '--git-common-dir'])))
const PLAN = join(ROOT, 'docs/plan')
const ICON = { todo: '⬜ Chờ', doing: '🔵 Đang làm', review: '🟡 Chờ duyệt', done: '✅ Xong' }

function load() {
  return readdirSync(PLAN).filter((f) => /^M\d\d-.+\.md$/.test(f)).sort().map((file) => {
    const text = readFileSync(join(PLAN, file), 'utf8')
    const get = (k) => text.match(new RegExp(`^${k}:[ \\t]*(.*)$`, 'm'))?.[1].trim() ?? ''
    const m = { file, id: get('id'), title: get('title'), size: get('size'), status: get('status'),
      updated: get('updated'), deps: get('deps').match(/M\d\d/g) ?? [] }
    if (!m.id || !ICON[m.status]) die(`Frontmatter sai trong docs/plan/${file}`)
    return m
  })
}
const isDone = (mods, id) => mods.find((m) => m.id === id)?.status === 'done'
const isReady = (mods, m) => m.status === 'todo' && m.deps.every((d) => isDone(mods, d))

function setStatus(m, status) {
  const path = join(PLAN, m.file)
  const today = new Date().toLocaleDateString('sv-SE')
  writeFileSync(path, readFileSync(path, 'utf8')
    .replace(/^status:.*$/m, `status: ${status}`).replace(/^updated:.*$/m, `updated: ${today}`))
}

function writeProgress() {
  const mods = load()
  const done = mods.filter((m) => m.status === 'done').length
  const ready = mods.filter((m) => isReady(mods, m))
  const rows = mods.map((m) => `| ${m.id} | [${m.title}](docs/plan/${m.file}) | ${ICON[m.status]}` +
    ` | ${m.deps.join(', ') || '-'} | ${m.size} | ${m.updated || '-'} |`)
  const edges = mods.flatMap((m) => m.deps.map((d) => `  ${d} --> ${m.id}`))
  const nodes = mods.map((m) => `  ${m.id}["${m.id} ${m.title}"]:::${m.status}`)
  writeFileSync(join(ROOT, 'PROGRESS.md'), `# Tiến độ CMS4VR: ${done}/${mods.length} module

> File tự sinh bởi \`scripts/module.mjs\`. Không sửa tay.

**Có thể chạy ngay:** ${ready.map((m) => `${m.id} ${m.title}`).join(' · ') || 'chưa có, chờ module đang làm hoàn tất'}

| Mã | Module | Trạng thái | Phụ thuộc | Cỡ | Cập nhật |
|---|---|---|---|---|---|
${rows.join('\n')}

\`\`\`mermaid
flowchart LR
${nodes.join('\n')}
${edges.join('\n')}
  classDef todo fill:#eee,stroke:#999,color:#333
  classDef doing fill:#cfe2ff,stroke:#0d6efd,color:#052c65
  classDef review fill:#fff3cd,stroke:#cc9a06,color:#664d03
  classDef done fill:#d1e7dd,stroke:#198754,color:#0a3622
\`\`\`
`)
}

function syncMain() {
  if (git(['branch', '--show-current']) !== 'main') die(`Thư mục gốc ${ROOT} phải ở nhánh main`)
  if (git(['status', '--porcelain', '--untracked-files=no'])) die('Nhánh main ở thư mục gốc còn thay đổi chưa commit')
  git(['pull', '--ff-only', 'origin', 'main'])
}
function saveMain(msg) {
  git(['add', 'PROGRESS.md', 'docs/plan'])
  git(['commit', '-m', msg])
  try { git(['push', 'origin', 'main']) } catch (e) {
    die(`Đã commit trên main nhưng push lỗi. Chạy "git pull --rebase=merges origin main" rồi "git push origin main".\n${e.stderr}`)
  }
}

// Mỗi worktree có cổng và database riêng để chạy song song không đụng nhau
function writeEnv(wt, n) {
  const src = join(ROOT, '.env')
  if (!existsSync(src)) return
  copyFileSync(src, join(wt, '.env'))
  let env = readFileSync(join(wt, '.env'), 'utf8')
  const set = (k, v) => {
    const re = new RegExp(`^${k}=.*$`, 'm')
    env = re.test(env) ? env.replace(re, () => `${k}=${v}`) : `${env.trimEnd()}\n${k}=${v}\n`
  }
  set('ADMIN_PORT', 3000 + n); set('API_PORT', 4000 + n); set('VIEWER_PORT', 5000 + n)
  env = env.replace(/^(DATABASE_URL=.*\/)cms4vr\b/m, `$1cms4vr_m${String(n).padStart(2, '0')}`)
  writeFileSync(join(wt, '.env'), env)
}

const [cmd = 'status', arg] = process.argv.slice(2)
if (cmd === 'status') {
  const mods = load()
  for (const m of mods) {
    console.log(`${m.id}  ${ICON[m.status].padEnd(13)} ${m.title}${isReady(mods, m) ? '   ← chạy được ngay' : ''}`)
  }
  process.exit(0)
}
if (cmd === 'render') { writeProgress(); process.exit(0) }
if (!['start', 'review', 'finish'].includes(cmd) || !/^M?\d{1,2}$/i.test(arg ?? '')) {
  die('Cách dùng: node scripts/module.mjs status | start 02 | review 02 | finish 02')
}

const n = Number(arg.replace(/\D/g, ''))
const id = `M${String(n).padStart(2, '0')}`
const branch = id.toLowerCase()
const wt = join(ROOT, '.worktrees', branch)
syncMain()
const mods = load()
const mod = mods.find((m) => m.id === id) ?? die(`Không có module ${id}`)

if (cmd === 'start') {
  if (existsSync(wt)) {
    if (!existsSync(join(wt, '.env'))) writeEnv(wt, n)
    console.log(`✔ ${id} đang làm dở (${ICON[mod.status]}). Tiếp tục trong: ${wt}`)
    process.exit(0)
  }
  if (mod.status === 'todo') {
    const missing = mod.deps.filter((d) => !isDone(mods, d))
    if (missing.length) die(`${id} còn chờ: ${missing.join(', ')}`)
    setStatus(mod, 'doing'); writeProgress(); saveMain(`chore(plan): bắt đầu ${id}`)
  } else if (mod.status === 'done') die(`${id} đã xong`)
  // Module đang làm dở trên máy khác: lấy lại nhánh từ GitHub
  git(['fetch', 'origin'])
  const has = (ref) => spawnSync('git', ['rev-parse', '--verify', '-q', ref], { cwd: ROOT }).status === 0
  if (has(`refs/heads/${branch}`)) git(['worktree', 'add', wt, branch])
  else if (has(`refs/remotes/origin/${branch}`)) git(['worktree', 'add', '--track', '-b', branch, wt, `origin/${branch}`])
  else git(['worktree', 'add', '--no-track', '-b', branch, wt, 'main'])
  writeEnv(wt, n)
  git(['push', '-u', 'origin', branch], wt)
  console.log(`✔ ${id} sẵn sàng. Làm việc trong: ${wt}`)
  process.exit(0)
}

if (!existsSync(wt)) die(`Không thấy worktree ${wt}`)
if (git(['status', '--porcelain'], wt)) die(`Worktree ${id} còn thay đổi chưa commit`)
if (!existsSync(join(wt, 'docs/handoff', `${id}.md`))) die(`Thiếu docs/handoff/${id}.md`)

if (cmd === 'review') {
  if (mod.status !== 'doing' && mod.status !== 'review') die(`${id} đang ở trạng thái "${mod.status}"`)
  git(['push', 'origin', branch], wt)
  if (mod.status === 'doing') { setStatus(mod, 'review'); writeProgress(); saveMain(`chore(plan): ${id} chờ duyệt`) }
  console.log(`✔ ${id} đang chờ duyệt`)
}

if (cmd === 'finish') {
  if (mod.status !== 'review') die(`${id} phải ở trạng thái "review" trước, hiện là "${mod.status}"`)
  try { git(['merge', '--no-edit', 'main'], wt) } catch {
    die(`Xung đột khi gộp main vào ${branch}. Giải quyết và commit trong ${wt}, rồi chạy lại finish.`)
  }
  const pkg = join(wt, 'package.json')
  if (existsSync(pkg) && JSON.parse(readFileSync(pkg, 'utf8')).scripts?.check) {
    const run = (c) => spawnSync(c, { cwd: wt, stdio: 'inherit', shell: true }).status
    if (run('pnpm install --frozen-lockfile') || run('pnpm check')) die('Kiểm tra sau khi gộp main bị lỗi, chưa merge')
    if (git(['status', '--porcelain'], wt)) die('pnpm check làm thay đổi file. Commit chúng rồi chạy lại finish.')
  }
  git(['push', 'origin', branch], wt)
  git(['merge', '--no-ff', '--no-commit', branch])
  setStatus(mod, 'done'); writeProgress(); saveMain(`feat: hoàn thành ${id} ${mod.title}`)
  try {
    git(['worktree', 'remove', wt])
    git(['branch', '-d', branch])
    git(['push', 'origin', '--delete', branch])
  } catch (e) { console.warn(`! Đã merge xong nhưng chưa dọn hết worktree/nhánh ${branch}: ${e.stderr || e.message}`) }
  const after = load()
  console.log(`✔ ${id} xong. Chạy được tiếp: ${after.filter((m) => isReady(after, m)).map((m) => m.id).join(', ') || '(không có)'}`)
}
