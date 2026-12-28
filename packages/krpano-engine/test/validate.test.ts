import { describe, expect, it } from 'vitest'
import { validateXml, type XmlContext } from '../src'

const codes = (xml: string, context: XmlContext = 'document', extra = {}) =>
  validateXml(xml, { context, ...extra }).map((i) => `${i.severity}:${i.code}@${i.line}:${i.column}`)

describe('validateXml', () => {
  it('lỗi cú pháp có số dòng', () => {
    expect(codes('<krpano>\n  <layer name="a">\n</krpano>')).toEqual([expect.stringMatching(/^error:XML_SYNTAX@3:/)])
    expect(codes('<krpano>\n<layer a="1" a="2" />\n</krpano>')).toEqual([expect.stringMatching(/^error:XML_SYNTAX@2:/)])
    expect(codes('<krpano>\n\n<layer text="a & b" />\n</krpano>')).toEqual([expect.stringMatching(/^error:XML_SYNTAX@3:/)])
    expect(codes('')).toHaveLength(1)
    expect(codes('<krpano><!-- a')).toHaveLength(1)
  })

  it('phần tử và thuộc tính lạ', () => {
    expect(codes('<krpano>\n<hotpsot name="a" />\n<layer name="b"\n  algin="top" skin_x="1" onclick="" x.mobile="2" />\n<skin_settings a="1" />\n</krpano>'))
      .toEqual(['warning:UNKNOWN_ELEMENT@2:1', expect.stringMatching(/^warning:UNKNOWN_ATTRIBUTE@4:/)])
  })

  it('tham chiếu scene và style', () => {
    const missing = `scene_${'0'.repeat(32)}`
    const xml = `<krpano>
<style name="s1" /><scene name="lobby" />
<hotspot name="a" style="s1|S1" onclick="loadscene(lobby, null, MERGE);" />
<hotspot name="b" style="s2" />
<hotspot name="c" onclick="loadscene(${missing});" />
<hotspot name="d" onclick="loadscene(get(x)); loadscene('pool', null);" />
</krpano>`
    expect(validateXml(xml).map((i) => [i.severity, i.code, i.line])).toEqual([
      ['error', 'MISSING_STYLE', 4], ['error', 'MISSING_SCENE', 5], ['warning', 'MISSING_SCENE', 6],
    ])
    expect(validateXml(xml, { scenes: [missing, 'pool'], styles: ['s2'] })).toEqual([])
  })

  it('đoạn XML: dòng và cột tính theo chuỗi người dùng nhập', () => {
    expect(codes('<scene name="x" />', 'scene')).toEqual(['error:FORBIDDEN_ELEMENT@1:1'])
    expect(codes('<layer name="ok" />\n  <image />', 'project')).toEqual(['error:FORBIDDEN_ELEMENT@2:3'])
  })

  it.each([
    '</krpano><krpano>', '<!-- mở', '<![CDATA[ mở', '<?xml version="1.0"?>', '<!DOCTYPE a [<!ENTITY x "y">]>', '<krpano />', '&xxe;',
  ])('đoạn XML không thoát được khỏi chỗ chèn: %s', (xml) => {
    for (const context of ['project', 'scene'] as const) {
      expect(validateXml(xml, { context }).some((i) => i.severity === 'error')).toBe(true)
    }
  })

  it('include', () => {
    expect(codes('<include url="%VIEWER%/plugins/fps.xml" />', 'project')).toEqual([])
    expect(codes('<include url="other.xml" />', 'project')).toHaveLength(1)
    expect(codes('<krpano><include url="parts/a.xml" /></krpano>', 'skin')).toEqual([])
    expect(codes('<krpano><include url="../a.xml" /></krpano>', 'skin')).toHaveLength(1)
  })

  it('khóa dịch của hệ thống, events không tên', () => {
    expect(codes(`<languages name="vi" s_${'a'.repeat(32)}="x" />`, 'project')).toEqual([expect.stringContaining('OVERRIDES_GENERATED')])
    expect(codes('<languages name="vi" admin_word="x" />', 'project')).toEqual([])
    expect(codes('<events onnewpano="x();" />', 'project')).toEqual([expect.stringContaining('warning:UNNAMED_EVENTS')])
  })
})
