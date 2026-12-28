/** Bộ dựng XML: escape đúng ngữ cảnh, thứ tự thuộc tính giữ nguyên, cùng input luôn ra cùng output. */

export type XmlValue = string | number | boolean | undefined
export type XmlAttrs = Record<string, XmlValue>
export type XmlChild = XmlElement | XmlCData | XmlRaw

export interface XmlElement {
  kind: 'element'
  name: string
  attrs: XmlAttrs
  children: XmlChild[]
}
interface XmlCData {
  kind: 'cdata'
  text: string
}
interface XmlRaw {
  kind: 'raw'
  xml: string
}

const NAME = /^[A-Za-z_][\w.-]*$/

export function el(name: string, attrs: XmlAttrs = {}, children: XmlChild[] = []): XmlElement {
  return { kind: 'element', name, attrs, children }
}
export const cdata = (text: string): XmlCData => ({ kind: 'cdata', text })
/** Chỉ dành cho XML nâng cao đã qua `validateXml` */
export const raw = (xml: string): XmlRaw => ({ kind: 'raw', xml })

/** Bỏ ký tự XML 1.0 không cho phép: ký tự điều khiển, surrogate lẻ, U+FFFE, U+FFFF */
export function stripInvalidXmlChars(text: string): string {
  return text
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
}

const ATTR_ESCAPES: Record<string, string> = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\n': '&#10;', '\r': '&#13;', '\t': '&#9;',
}
export const escapeAttr = (text: string): string =>
  stripInvalidXmlChars(text).replace(/[&<>"\n\r\t]/g, (c) => ATTR_ESCAPES[c]!)

/** `]]>` được tách thành hai khối CDATA */
export const escapeCData = (text: string): string =>
  `<![CDATA[${stripInvalidXmlChars(text).replaceAll(']]>', ']]]]><![CDATA[>')}]]>`

/** Không dùng dạng mũ (1e-7), không có -0 */
export function formatNumber(n: number): string {
  if (!Number.isFinite(n) || Math.abs(n) >= 1e15) throw new TypeError(`Số không hợp lệ: ${n}`)
  if (Number.isInteger(n)) return String(n)
  const text = n.toFixed(6).replace(/\.?0+$/, '')
  return text === '-0' ? '0' : text
}

const formatValue = (v: string | number | boolean): string =>
  typeof v === 'number' ? formatNumber(v) : escapeAttr(String(v))

function assertName(name: string): void {
  if (!NAME.test(name)) throw new TypeError(`Tên XML không hợp lệ: ${JSON.stringify(name)}`)
}

function write(node: XmlChild, indent: string, out: string[]): void {
  if (node.kind === 'cdata') {
    out.push(indent + escapeCData(node.text))
    return
  }
  if (node.kind === 'raw') {
    out.push(node.xml)
    return
  }
  assertName(node.name)
  let open = `${indent}<${node.name}`
  for (const [key, value] of Object.entries(node.attrs)) {
    if (value === undefined) continue
    assertName(key)
    open += ` ${key}="${formatValue(value)}"`
  }
  if (node.children.length === 0) {
    out.push(`${open} />`)
    return
  }
  out.push(`${open}>`)
  for (const child of node.children) write(child, `${indent}\t`, out)
  out.push(`${indent}</${node.name}>`)
}

export function renderXml(root: XmlElement): string {
  const out: string[] = []
  write(root, '', out)
  return `${out.join('\n')}\n`
}
