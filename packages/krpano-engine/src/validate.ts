import { SaxesParser } from 'saxes'
import type { Issue, IssueCode } from './issues'
import { BRAND_ZORDER, isReservedKey, isReservedName } from './names'
import { ELEMENTS, isCustomElement, isKnownAttribute, VIEW_GENERATED_ATTRIBUTES } from './schema'

/**
 * - `document`: file hoàn chỉnh, gốc là <krpano>, do engine sinh.
 * - `skin`: file XML của skin, gốc là <krpano>.
 * - `project`, `scene`: đoạn XML nâng cao của người dùng, không có <krpano> bao ngoài.
 */
export type XmlContext = 'document' | 'skin' | 'project' | 'scene'

export interface ValidateOptions {
  /** Mặc định `document` */
  context?: XmlContext
  /** Tên scene có thật. Bỏ trống ở skin và đoạn XML thì không kiểm tham chiếu scene */
  scenes?: Iterable<string>
  /** Style khai báo ở file khác. Bỏ trống ở skin và đoạn XML thì không kiểm tham chiếu style */
  styles?: Iterable<string>
}

interface Position {
  line: number
  column: number
}
interface Attribute extends Position {
  name: string
  value: string
}

const WRAP_OPEN = '<krpano>'
const FORBIDDEN: Record<XmlContext, string[]> = {
  document: [],
  skin: ['scene', 'image', 'preview'],
  project: ['krpano', 'scene', 'image', 'preview'],
  scene: ['krpano', 'scene', 'image', 'preview', 'include', 'languages'],
}
const VIEWER_INCLUDE = /^%viewer%\/plugins\/[\w-]+\.xml$/i
const LOCAL_INCLUDE = /^(?!.*\.\.)(?![a-z][a-z0-9+.-]*:|[/\\])[\w\-./ ]+$/i
const PLUGIN_URL = /plugins\/[\w-]+\.js/i
const STATIC_LOADSCENE = /\bloadscene\(\s*(['"]?)([a-z_]\w*)\1\s*[,)]/gi
const DYNAMIC_VALUE = /^\s*(get|calc):/i

export const mentionsBranding = (text: string): boolean => /cms_brand/i.test(text)

export function validateXml(xml: string, options: ValidateOptions = {}): Issue[] {
  const context = options.context ?? 'document'
  const fragment = context === 'project' || context === 'scene'
  const issues: Issue[] = []
  const report = (severity: Issue['severity'], code: IssueCode, message: string, at: Position) => {
    // Đoạn XML được bọc trong <krpano> trên cùng dòng đầu, nên chỉ cột của dòng 1 bị lệch
    const column = fragment && at.line === 1 ? Math.max(1, at.column - WRAP_OPEN.length) : at.column
    issues.push({ severity, code, message, line: at.line, column })
  }

  const scenes = new Set([...(options.scenes ?? [])].map((s) => s.toLowerCase()))
  const styles = new Set([...(options.styles ?? [])].map((s) => s.toLowerCase()))
  const checkScenes = context === 'document' || options.scenes !== undefined
  const checkStyles = context === 'document' || options.styles !== undefined
  const sceneRefs: (Position & { name: string })[] = []
  const styleRefs: (Position & { name: string })[] = []
  let hasInclude = false
  let syntaxError = false
  let elementCount = 0
  let start: Position = { line: 1, column: 1 }
  let attributes: Attribute[] = []

  const source = fragment ? `${WRAP_OPEN}${xml}</krpano>` : xml
  const parser = new SaxesParser({ position: true })
  const here = (): Position => ({ line: parser.line, column: Math.max(1, parser.columnIndex) })

  const checkText = (text: string, at: Position) => {
    if (context !== 'document' && mentionsBranding(text)) {
      report('error', 'PROTECTED_BRANDING', 'Không được tham chiếu tới logo nhà cung cấp', at)
    }
    for (const match of text.matchAll(STATIC_LOADSCENE)) sceneRefs.push({ ...at, name: match[2]! })
  }

  const checkInclude = (url: Attribute | undefined) => {
    hasInclude = true
    if (context === 'document') return
    const allowed = url && (VIEWER_INCLUDE.test(url.value) || (context === 'skin' && LOCAL_INCLUDE.test(url.value)))
    if (!allowed) report('error', 'FORBIDDEN_ELEMENT', 'Chỉ được include file trong %VIEWER%/plugins/', url ?? start)
  }

  const checkElement = (element: string, attrs: Attribute[]) => {
    const get = (name: string) => attrs.find((a) => a.name === name)
    const isWrapper = fragment && elementCount === 1
    if (isWrapper) return
    if (elementCount === 1 && element !== 'krpano') {
      report('error', 'XML_SYNTAX', 'Phần tử gốc phải là <krpano>', start)
    }
    if (FORBIDDEN[context].includes(element) || (elementCount > 1 && element === 'krpano')) {
      report('error', 'FORBIDDEN_ELEMENT', `Không được dùng <${element}> ở đây`, start)
      return
    }
    const known = ELEMENTS.get(element)
    if (known === undefined && !isCustomElement(element)) {
      report('warning', 'UNKNOWN_ELEMENT', `Phần tử <${element}> không có trong KRPano 1.25`, start)
    }
    const isPlugin = PLUGIN_URL.test(get('url')?.value ?? '') || /krpanomaps/i.test(get('style')?.value ?? '')
    if (known && !isPlugin) {
      for (const attr of attrs) {
        if (!isKnownAttribute(known, attr.name)) {
          report('warning', 'UNKNOWN_ATTRIBUTE', `<${element}> không có thuộc tính "${attr.name}"`, attr)
        }
      }
    }

    const name = get('name')
    if (element === 'include') checkInclude(get('url'))
    if (element === 'scene' && name) scenes.add(name.value.toLowerCase())
    if (element === 'style' && name) styles.add(name.value.toLowerCase())
    const style = get('style')
    if (style && !DYNAMIC_VALUE.test(style.value)) {
      for (const ref of style.value.replace(/^\s*link:/i, '').split('|')) {
        if (ref.trim()) styleRefs.push({ ...style, name: ref.trim() })
      }
    }
    if (context === 'document') return

    if (element.startsWith('cms_') || (name && element !== 'languages' && isReservedName(name.value.trim()))) {
      report('error', 'RESERVED_NAME', 'Tên bắt đầu bằng cms_, scene_<id>, hs_<id> dành cho hệ thống', name ?? start)
    }
    if (element === 'events' && !name) {
      report('warning', 'UNNAMED_EVENTS', '<events> nên có name để không ghi đè sự kiện khác', start)
    }
    for (const attr of attrs) {
      const base = attr.name.split('.')[0]!
      if (base === 'zorder' && Number(attr.value) >= BRAND_ZORDER) {
        report('error', 'PROTECTED_BRANDING', `zorder phải nhỏ hơn ${BRAND_ZORDER}`, attr)
      }
      if (element === 'languages' && isReservedKey(base)) {
        report('error', 'OVERRIDES_GENERATED', `Khóa dịch "${attr.name}" do hệ thống sinh`, attr)
      }
      if (context === 'scene' && element === 'view' && VIEW_GENERATED_ATTRIBUTES.includes(base)) {
        report('error', 'OVERRIDES_GENERATED', `Sửa "${attr.name}" trong phần góc nhìn của scene, không sửa bằng XML`, attr)
      }
    }
  }

  parser.on('error', (error) => {
    if (syntaxError) return
    syntaxError = true
    // Với "&" lẻ, saxes chỉ báo khi gặp ";" hoặc hết file, có thể cách chỗ sai nhiều dòng
    const ampersand = strayAmpersand(source)
    const at = here()
    if (ampersand && (ampersand.line < at.line || (ampersand.line === at.line && ampersand.column <= at.column))) {
      report('error', 'XML_SYNTAX', 'Ký tự & phải viết là &amp;', ampersand)
    } else {
      report('error', 'XML_SYNTAX', error.message.replace(/^\d+:\d+:\s*/, ''), at)
    }
  })
  parser.on('doctype', () => report('error', 'FORBIDDEN_ELEMENT', 'Không được dùng DOCTYPE', here()))
  parser.on('processinginstruction', () => report('error', 'FORBIDDEN_ELEMENT', 'Không được dùng <?...?>', here()))
  parser.on('opentagstart', (tag) => {
    const at = here()
    start = { line: at.line, column: Math.max(1, at.column - tag.name.length - 1) }
    attributes = []
  })
  parser.on('attribute', ({ name, value }) => {
    attributes.push({ name: name.toLowerCase(), value, ...here() })
  })
  parser.on('opentag', (tag) => {
    if (syntaxError) return
    elementCount++
    checkElement(tag.name.toLowerCase(), attributes)
    for (const attr of attributes) checkText(`${attr.name}=${attr.value}`, attr)
  })
  parser.on('text', (text) => checkText(text, here()))
  parser.on('cdata', (text) => checkText(text, here()))

  parser.write(source).close()
  if (syntaxError) return issues.filter((i) => i.code === 'XML_SYNTAX')

  if (checkScenes) {
    for (const ref of sceneRefs) {
      if (scenes.has(ref.name.toLowerCase())) continue
      // Tên khác dạng scene_<id> có thể là biến KRPano
      const severity = isReservedName(ref.name) ? 'error' : 'warning'
      report(severity, 'MISSING_SCENE', `Không có scene "${ref.name}"`, ref)
    }
  }
  if (checkStyles) {
    for (const ref of styleRefs) {
      if (styles.has(ref.name.toLowerCase())) continue
      report(hasInclude ? 'warning' : 'error', 'MISSING_STYLE', `Không có style "${ref.name}"`, ref)
    }
  }
  return issues.sort((a, b) => a.line! - b.line! || a.column! - b.column!)
}

function strayAmpersand(xml: string): Position | undefined {
  const visible = xml.replace(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>/g, (s) => s.replace(/[^\n]/g, ' '))
  const index = visible.search(/&(?!(#\d+|#x[\da-f]+|[a-z][\w.-]*);)/i)
  if (index < 0) return undefined
  const before = visible.slice(0, index).split('\n')
  return { line: before.length, column: before.at(-1)!.length + 1 }
}

export const hasErrors = (issues: Issue[]): boolean => issues.some((i) => i.severity === 'error')
