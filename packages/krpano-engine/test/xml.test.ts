import { SaxesParser } from 'saxes'
import { describe, expect, it } from 'vitest'
import { cdata, el, renderXml, safeText } from '../src'
import { formatNumber } from '../src/xml'
import { attackStrings } from './fixtures/load'

function parse(xml: string) {
  const parser = new SaxesParser()
  const elements: { name: string; attributes: Record<string, string> }[] = []
  let text = ''
  parser.on('error', (e) => { throw e })
  parser.on('opentag', (t) => elements.push({ name: t.name, attributes: t.attributes }))
  parser.on('cdata', (t) => { text += t })
  parser.write(xml).close()
  return { elements, text }
}

describe('bộ dựng XML', () => {
  it.each([...attackStrings, 'dòng 1\ndòng 2\ttab\r'])('thuộc tính và CDATA giữ nguyên %j', (value) => {
    const out = parse(renderXml(el('a', { v: value }, [cdata(value)])))
    expect(out.elements).toEqual([{ name: 'a', attributes: { v: value } }])
    // Trình đọc XML luôn đổi \r thành \n trong nội dung
    expect(out.text).toBe(value.replace(/\r/g, '\n'))
  })

  it('bỏ ký tự XML không cho phép, giữ emoji', () => {
    expect(renderXml(el('a', { v: 'a\u0000\u0008\uD800b\uFFFF🏊' }))).toBe('<a v="ab🏊" />\n')
  })

  it('từ chối tên phần tử, tên thuộc tính lạ', () => {
    expect(() => renderXml(el('a b'))).toThrow()
    expect(() => renderXml(el('a', { 'x="1" y': 1 }))).toThrow()
  })

  it('ghi số không có dạng mũ', () => {
    expect([1e-7, -0, 100, 0.1 + 0.2, -12.5].map(formatNumber)).toEqual(['0', '0', '100', '0.3', '-12.5'])
    expect(() => formatNumber(NaN)).toThrow()
    expect(() => formatNumber(1e21)).toThrow()
  })
})

describe('safeText', () => {
  it.each(attackStrings)('%j không còn ký tự KRPano diễn giải được', (value) => {
    const safe = safeText(value)
    expect(safe.replace(/&#\d+;/g, '')).not.toMatch(/[<>"'`[\]{}:%$|\\&]/)
    expect(safe.replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))).toBe(value)
  })
})
