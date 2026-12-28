import { AssetUrl, type SkinFiles, type SkinParam, type SkinSettings } from '@cms4vr/contracts'
import { el, renderXml, safeText, type XmlValue } from '@cms4vr/krpano-engine'
import { decodeSkinFile } from './files'
import { fail } from './issues'
import { readManifest } from './package'
import { mergeParams } from './params'

export interface ResolveOptions {
  /**
   * Media id → đường dẫn ảnh, cùng dạng với asset trong tour: tương đối với index.xml, hoặc bắt đầu bằng "/" khi preview.
   * Phải kiểm media thuộc đúng tổ chức của project.
   */
  resolveImage: (mediaId: string) => string | undefined
  /** Thư mục skin trong bản tour, mặc định "skin" (khớp với buildTour) */
  dir?: string
}

export interface ResolvedSkinFile {
  path: string
  content: string | Uint8Array
}

export interface ResolvedSkin {
  /** skin.xml, skin.css, skin.js, assets/… và hai file sinh ra: settings.css, settings.json */
  files: ResolvedSkinFile[]
  /** Nội dung settings.json, gửi cho cms4vrStart hoặc updateSettings */
  settings: SkinSettings
  /** Nội dung settings.css */
  css: string
}

/** Chỉ dùng khi soạn hoặc đóng gói; không thuộc bản tour */
const PACKAGE_ONLY = /^(skin\.json|README\.md|thumbnail\.\w+)$/

/** Ghép file skin với giá trị tham số. Không sửa gói gốc nên một skin dùng được cho nhiều project. */
export function resolveSkin(files: SkinFiles, overrides: Record<string, unknown>, options: ResolveOptions): ResolvedSkin {
  const dir = options.dir ?? 'skin'
  const manifest = readManifest(files)
  const values = mergeParams(manifest, overrides)

  const settings: SkinSettings = {}
  const xml: Record<string, XmlValue> = {}
  const css: string[] = []
  for (const param of manifest.params) {
    const raw = values[param.key]!
    const value = param.type === 'image' ? imageUrl(param, raw as string | null, dir, options.resolveImage) : raw
    settings[param.key] = value
    xml[param.key] = xmlValue(param, value)
    css.push(`  --skin-${param.key.replaceAll('_', '-')}: ${cssValue(param, value)};`)
  }
  const stylesheet = `:root {\n${css.join('\n')}\n}\n`

  const out: ResolvedSkinFile[] = []
  for (const [path, content] of Object.entries(files)) {
    if (PACKAGE_ONLY.test(path)) continue
    if (path === 'skin.xml') out.push({ path: `${dir}/${path}`, content: injectSettings(content as string, xml) })
    else out.push({ path: `${dir}/${path}`, content: typeof content === 'string' ? content : decodeSkinFile(content) })
  }
  out.push(
    { path: `${dir}/settings.css`, content: stylesheet },
    { path: `${dir}/settings.json`, content: `${JSON.stringify(settings, null, 2)}\n` },
  )
  return { files: out, settings, css: stylesheet }
}

function imageUrl(param: SkinParam, value: string | null, dir: string, resolve: ResolveOptions['resolveImage']): string | null {
  if (!value) return null
  if (value.startsWith('assets/')) return `${dir}/${value}`
  const url = resolve(value)
  if (url === undefined) return fail(param.key, 'Không tìm thấy ảnh trong Media')
  if (url.startsWith('//') || !AssetUrl.safeParse(url.replace(/^\//, '')).success) return fail(param.key, 'Đường dẫn ảnh không hợp lệ')
  return url
}

function xmlValue(param: SkinParam, value: string | number | boolean | null): XmlValue {
  if (value === null) return ''
  if (param.type === 'color') return `0x${(value as string).slice(1).toUpperCase()}`
  if (param.type === 'text') return safeText(value as string)
  // Đặt url lúc chạy không tự tính theo vị trí file XML, nên ghi đủ gốc
  if (param.type === 'image') return (value as string).startsWith('/') ? value : `%FIRSTXML%/${value as string}`
  return value
}

const cssString = (text: string) =>
  `"${text.replace(/[^\p{L}\p{N} _.,/~-]/gu, (c) => `\\${c.codePointAt(0)!.toString(16)} `)}"`

function cssValue(param: SkinParam, value: string | number | boolean | null): string {
  if (value === null) return 'none'
  if (param.type === 'image') {
    const url = value as string
    return `url(${cssString(url.startsWith('/') ? url : `../${url}`)})`
  }
  if (param.type === 'text') return cssString(value as string)
  if (param.type === 'enum') return /^[A-Za-z][\w-]*$/.test(value as string) ? (value as string) : cssString(value as string)
  if (param.type === 'boolean') return value ? '1' : '0'
  return String(value)
}

/** Thẻ gốc, bỏ qua khai báo XML và chú thích đứng trước; thuộc tính có thể chứa ">" */
const ROOT = /^(\uFEFF?(?:\s|<\?xml[^>]*\?>|<!--[\s\S]*?-->)*<krpano\b(?:[^>"'/]|"[^"]*"|'[^']*')*)(\/?)>/i

/** Đặt <skin_settings> lên đầu để mọi phần tử sau đó đọc được ngay lúc nạp */
function injectSettings(xml: string, attrs: Record<string, XmlValue>): string {
  const match = ROOT.exec(xml)
  if (!match) return fail('skin.xml', 'Phần tử gốc phải là <krpano>')
  const element = `\n\t${renderXml(el('skin_settings', attrs)).trim()}`
  const rest = xml.slice(match[0].length)
  return match[2] ? `${match[1]!.trimEnd()}>${element}\n</krpano>${rest}` : `${match[0]}${element}${rest}`
}
