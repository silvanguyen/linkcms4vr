type Props = Record<string, string | number | boolean | EventListener | undefined>

/** `text` luôn là chữ thuần; `on*` nhận hàm; còn lại là thuộc tính HTML */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue
    if (typeof value === 'function') element.addEventListener(key.slice(2), value)
    else if (key === 'text') element.textContent = String(value)
    else element.setAttribute(key, value === true ? '' : String(value))
  }
  element.append(...children)
  return element
}

const ALLOWED = new Set([
  'P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'UL', 'OL', 'LI', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'A', 'SPAN', 'DIV', 'HR',
])
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE', 'NOSCRIPT', 'SVG', 'MATH'])

export const isSafeUrl = (url: string): boolean => /^(https?:\/\/|mailto:|tel:)/i.test(url)

/**
 * HTML đã được làm sạch ở server. Runtime lọc lại bằng danh sách cho phép, dựng cây mới nên không thuộc tính nào lọt qua
 * ngoài href.
 */
export function safeHtml(html: string): DocumentFragment {
  const copy = (from: Node, to: Node): void => {
    for (const node of from.childNodes) {
      if (node.nodeType === 3) to.appendChild(document.createTextNode(node.textContent ?? ''))
      if (node.nodeType !== 1) continue
      const source = node as Element
      const tag = source.tagName.toUpperCase()
      if (DROP.has(tag)) continue
      if (!ALLOWED.has(tag)) {
        copy(source, to)
        continue
      }
      const element = document.createElement(tag)
      const href = source.getAttribute('href')
      if (tag === 'A' && href && isSafeUrl(href)) {
        element.setAttribute('href', href)
        element.setAttribute('target', '_blank')
        element.setAttribute('rel', 'noopener noreferrer')
      }
      copy(source, element)
      to.appendChild(element)
    }
  }
  const out = document.createDocumentFragment()
  copy(new DOMParser().parseFromString(html, 'text/html').body, out)
  return out
}

/** Chữ engine đưa vào XML ở dạng entity (safeText); đọc ngược về chữ thuần */
export const decodeEntities = (html: string): string =>
  new DOMParser().parseFromString(html.replace(/<br\s*\/?>/gi, '\n'), 'text/html').body.textContent ?? ''
