import { SkinManifest, type SkinFiles } from '@cms4vr/contracts'
import { validateXml } from '@cms4vr/krpano-engine'
import { SaxesParser } from 'saxes'
import { assertSkinLimits, LIMITS, skinFileSize } from './files'
import { SkinError, type SkinIssue } from './issues'
import { looksLikeCode, paramProblem } from './params'

/** KRPano hiểu riêng các thuộc tính này nên không dùng làm khóa trong <skin_settings> */
const RESERVED_KEYS = new Set(['name', 'if', 'devices', 'style', 'keep', 'url'])
/** Giá trị enum đi thẳng vào XML và CSS */
const ENUM_VALUE = /^[\p{L}\p{N}][\p{L}\p{N}_ .,-]{0,99}$/u
const NAMED = new Set(['layer', 'plugin', 'hotspot', 'style', 'action', 'events'])
const LOCAL_ASSET = /^assets\//

/** Đọc skin.json. Ném SkinError khi thiếu hoặc sai. */
export function readManifest(files: SkinFiles): SkinManifest {
  const source = files['skin.json']
  if (typeof source !== 'string') throw new SkinError('Gói thiếu skin.json', [{ path: 'skin.json', message: 'Thiếu file' }])
  let json: unknown
  try {
    json = JSON.parse(source)
  } catch (error) {
    throw new SkinError('skin.json không phải JSON hợp lệ', [{ path: 'skin.json', message: (error as Error).message }])
  }
  const parsed = SkinManifest.safeParse(json)
  if (!parsed.success) {
    throw new SkinError('skin.json không hợp lệ', parsed.error.issues.map((i) => ({
      path: 'skin.json',
      message: `${i.path.join('.')}: ${i.message}`,
    })))
  }
  return parsed.data
}

/** Kiểm toàn bộ gói trước khi phát hành. Trả về manifest; ném SkinError kèm mọi lỗi tìm được. */
export function validateSkin(files: SkinFiles): SkinManifest {
  assertSkinLimits(files)
  const manifest = readManifest(files)
  const issues = [...manifestIssues(manifest, files), ...xmlIssues(files)]
  if (issues.length) throw new SkinError('Gói skin có lỗi', issues)
  return manifest
}

function manifestIssues(manifest: SkinManifest, files: SkinFiles): SkinIssue[] {
  const issues: SkinIssue[] = []
  const report = (message: string, path = 'skin.json') => issues.push({ path, message })
  for (const path of [manifest.entry.xml, manifest.entry.css, manifest.entry.js, manifest.thumbnail]) {
    if (path && !Object.hasOwn(files, path)) report('Thiếu file khai báo trong skin.json', path)
  }
  if (!/^thumbnail\.\w+$/.test(manifest.thumbnail)) report('thumbnail phải là file thumbnail.jpg, .png hoặc .webp ở gốc gói')
  else if (Object.hasOwn(files, manifest.thumbnail) && skinFileSize(files[manifest.thumbnail]!) > LIMITS.thumbnailBytes) {
    report(`Thumbnail lớn hơn ${LIMITS.thumbnailBytes / 1024} KB`, manifest.thumbnail)
  }

  const keys = new Set<string>()
  for (const param of manifest.params) {
    const where = `Tham số "${param.key}"`
    if (keys.has(param.key)) report(`${where} bị trùng`)
    keys.add(param.key)
    if (RESERVED_KEYS.has(param.key)) report(`${where} trùng tên dành riêng của KRPano`)
    if (param.type === 'number' && param.min > param.max) report(`${where} có min lớn hơn max`)
    if (param.type === 'enum') {
      for (const { value } of param.options) if (!ENUM_VALUE.test(value) || looksLikeCode(value)) report(`${where} có lựa chọn "${value}" chứa ký tự không được phép`)
    }
    if (param.type === 'image') {
      // Mặc định của ảnh là file trong gói; media id chỉ có nghĩa trong một tổ chức
      const missing = param.default !== null && !(LOCAL_ASSET.test(param.default) && Object.hasOwn(files, param.default))
      if (missing) report(`${where}: mặc định phải là null hoặc file có thật trong assets/`)
      continue
    }
    const problem = paramProblem(param, param.default)
    if (problem) report(`${where}: giá trị mặc định sai. ${problem}`)
  }
  return issues
}

function xmlIssues(files: SkinFiles): SkinIssue[] {
  const issues: SkinIssue[] = []
  let roots = 0
  for (const [path, source] of Object.entries(files)) {
    if (!path.endsWith('.xml') || typeof source !== 'string') continue
    const found = validateXml(source, { context: 'skin' }).filter((i) => i.severity === 'error')
    issues.push(...found.map(({ message, line }) => ({ path, message, line })))
    if (found.length === 0) roots += structureIssues(path, source, files, issues)
  }
  if (roots !== 1 && !issues.length) {
    issues.push({ path: 'skin.xml', message: 'Skin phải có đúng một layer gốc tên "skin_root"' })
  }
  return issues
}

/** Quy ước docs/KRPANO.md mục 4. XML đã qua validateXml nên chắc chắn đúng cú pháp. Trả về số layer skin_root. */
function structureIssues(path: string, source: string, files: SkinFiles, issues: SkinIssue[]): number {
  let roots = 0
  let layerDepth = 0
  const parser = new SaxesParser({ position: true })
  const report = (message: string) => issues.push({ path, message, line: parser.line })
  parser.on('opentag', (tag) => {
    const element = tag.name.toLowerCase()
    const attrs = Object.fromEntries(Object.entries(tag.attributes).map(([k, v]) => [k.toLowerCase(), v]))
    if (element === 'skin_settings') report('<skin_settings> do hệ thống sinh; khai báo tham số trong skin.json')
    if (element === 'contextmenu') report('Không được sửa context menu của KRPano')
    if (NAMED.has(element) && !/^skin_\w+$/i.test(attrs.name ?? '')) report(`<${element}> phải có name bắt đầu bằng "skin_"`)
    if (element === 'include') {
      const url = attrs.url ?? ''
      if (!/^%viewer%/i.test(url) && !Object.hasOwn(files, relativeTo(path, url))) report(`Không có file "${url}" trong gói`)
    }
    if (element !== 'layer') return
    const isRoot = attrs.name?.toLowerCase() === 'skin_root'
    if (isRoot) roots++
    if (layerDepth === 0 && !isRoot && attrs.parent?.toLowerCase() !== 'skin_root') report('Mọi layer phải nằm trong skin_root')
    if (layerDepth > 0 && attrs.parent !== undefined) report('Layer nằm trong skin_root không được đặt parent khác')
    layerDepth++
  })
  parser.on('closetag', (tag) => {
    if (tag.name.toLowerCase() === 'layer') layerDepth--
  })
  parser.write(source).close()
  return roots
}

const relativeTo = (file: string, url: string) => file.slice(0, file.lastIndexOf('/') + 1) + url

/** Đổi slug, tên trong skin.json khi clone, nhập hay đổi tên */
export function withIdentity(files: SkinFiles, identity: { slug: string; name: string }): SkinFiles {
  const manifest = { ...(JSON.parse(files['skin.json'] as string) as object), ...identity }
  return { ...files, 'skin.json': `${JSON.stringify(manifest, null, 2)}\n` }
}
