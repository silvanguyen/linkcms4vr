import { join } from 'node:path'
import type { Hotspot, HotspotAction, TourDocument } from '@cms4vr/contracts'
import { describe, expect, it } from 'vitest'
import { hasErrors, hotspotName, sceneName, TourBuildError, validateXml } from '../src'
import { attackStrings, both, build, fullTour, skin, tourWith, uuid } from './fixtures/load'

const image = (extra: Partial<Hotspot> = {}): Hotspot =>
  ({ id: uuid('a0000009', 1), type: 'image', ath: 0, atv: 0, ...extra }) as Hotspot
const hotspotLine = (xml: string, n = 1) => xml.split('\n').find((l) => l.includes(hotspotName(uuid('a0000009', n)))) ?? ''

describe('golden file', () => {
  const { files, issues } = build(fullTour())
  it('sinh đúng bộ file, không có vấn đề', () => {
    expect(files.map((f) => f.path)).toEqual(['index.xml', 'tour.xml', 'advanced.xml', 'branding.xml', 'data.json'])
    expect(issues).toEqual([])
  })
  // Đổi output có chủ ý: chạy vitest -u rồi xem lại diff
  it.each(files)('$path', async ({ path, content }) => {
    await expect(content).toMatchFileSnapshot(join(__dirname, 'golden/full-tour', path))
  })
  it('cùng input ra cùng output', () => expect(build(fullTour()).files).toEqual(files))
  it('XML tự sinh qua được validateXml', () => {
    const scenes = fullTour().scenes.map((s) => sceneName(s.id))
    for (const f of files.filter((f) => f.path.endsWith('.xml'))) {
      expect(validateXml(f.content, { scenes, styles: ['krpanomaps'] }), f.path).toEqual([])
    }
  })
})

it('preview chỉ khác publish ở đường dẫn asset', () => {
  const publish = build(fullTour()).files
  const preview = build(fullTour(), { mode: 'preview', assetBase: '/preview-assets/' }).files
  const strip = (text: string) => text.replaceAll('/preview-assets/', '').replace('%FIRSTXML%/', '')
  expect(preview.map((f) => strip(f.content))).toEqual(publish.map((f) => strip(f.content)))
  expect(preview[1]!.content).toContain('url="/preview-assets/media/lobby/%s/l%l/%v/l%l_%s_%v_%h.png"')
})

describe('chèn mã', () => {
  it.each(attackStrings)('tên scene, chữ, tooltip chứa %j', (text) => {
    const doc = tourWith([
      { ...image({ tooltip: both(text) }) },
      { id: uuid('a0000009', 2), type: 'text', ath: 0, atv: 0, text: both(text) },
    ])
    doc.scenes[0]!.name = both(text)
    const { file, issues } = build(doc)
    const clean = tourWith([
      { ...image({ tooltip: both('x') }) },
      { id: uuid('a0000009', 2), type: 'text', ath: 0, atv: 0, text: both('x') },
    ])
    clean.scenes[0]!.name = both('x')
    const withoutLanguages = (xml: string) => xml.split('\n').filter((l) => !l.includes('<languages')).join('\n')
    // Chữ người dùng chỉ được phép làm thay đổi bảng <languages>
    expect(withoutLanguages(file('tour.xml'))).toBe(withoutLanguages(build(clean).file('tour.xml')))
    expect(issues).toEqual([])
    expect(validateXml(file('tour.xml'))).toEqual([])
    expect(JSON.parse(file('data.json')).scenes[0].name.vi).toBe(text)
  })

  it.each<HotspotAction>([
    { type: 'openInfo', title: both("');js(pwned(1));//"), body: both('</script><b>') },
    { type: 'openPopup', url: "https://example.com/');js(pwned(1));//" },
    { type: 'openUrl', url: 'https://example.com/?a="b"', target: '_blank' },
  ])('action $type không đưa dữ liệu vào chuỗi action', (action) => {
    const { file } = build(tourWith([image({ action, onOver: action, onOut: action })]))
    expect(hotspotLine(file('tour.xml'))).toContain(
      `onclick="js(cms4vr.hotspot(get(name)));" onover="js(cms4vr.hotspot(get(name), 'over'));" onout="js(cms4vr.hotspot(get(name), 'out'));"`,
    )
    expect(file('data.json')).not.toContain('<')
    expect(JSON.parse(file('data.json')).hotspots[hotspotName(uuid('a0000009', 1))].action).toEqual(action)
  })

  it.each(['javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', '//evil.test'])('từ chối URL %s', (url) => {
    expect(() => build(tourWith([image({ action: { type: 'openUrl', url, target: '_blank' } })]))).toThrow(TourBuildError)
  })

  it.each(["a'b.png", 'a|b.png', 'a);b.png', ' a.png', 'https://evil.test/a.png', '../a.png', '%VIEWER%/a.png', 'calc:1'])(
    'từ chối đường dẫn asset %j', (iconUrl) => {
      expect(() => build(tourWith([image({ iconUrl } as Partial<Hotspot>)]))).toThrow(TourBuildError)
    })

  it('từ chối assetBase và skinUrl ngoài host', () => {
    expect(() => build(fullTour(), { mode: 'preview', assetBase: 'https://evil.test/' })).toThrow(TourBuildError)
    expect(() => build(fullTour(), { mode: 'preview', assetBase: '/a/../b/' })).toThrow(TourBuildError)
    expect(() => build(fullTour(), { assetBase: '/x/' })).toThrow(TourBuildError)
    expect(() => build(fullTour(), { skinUrl: '../skin.xml' })).toThrow(TourBuildError)
  })
})

describe('logo nhà cung cấp', () => {
  const hasLogo = (b: ReturnType<typeof build>) =>
    b.file('branding.xml').includes('<layer name="cms_brand"') &&
    b.file('index.xml').lastIndexOf('<include') === b.file('index.xml').indexOf('<include url="branding.xml"')

  it.each(['minimal', 'modern', 'luxury'])('tour selfService có logo với skin %s, kèm XML nâng cao', (name) => {
    const doc = fullTour()
    expect(hasErrors(validateXml(skin(name), { context: 'skin' }))).toBe(false)
    const built = build(doc, { skinUrl: `skins/${name}.xml`, branding: false })
    expect(built.file('index.xml')).toContain(`<include url="skins/${name}.xml" />\n\t<include url="advanced.xml" />`)
    expect(hasLogo(built)).toBe(true)
  })

  it('chỉ tour nội bộ mới bỏ được logo', () => {
    const doc: TourDocument = { ...fullTour(), project: { ...fullTour().project, selfService: false } }
    expect(hasLogo(build(doc))).toBe(true)
    expect(hasLogo(build(doc, { branding: false }))).toBe(false)
  })

  it.each([
    '<layer name="cms_brand" visible="false" />',
    '<layer name="CMS_Brand" visible="false" />',
    '<events name="x" onnewpano="set(layer[cms_brand].visible, false);" />',
    '<action name="x">removelayer(cms_&#98;rand);</action>',
    '<action name="x" type="Javascript"><![CDATA[krpano.get("layer[cms_brand]").alpha = 0]]></action>',
    '<set var="layer[cms_brand].alpha" val="0" />',
    '<layer name="x" zorder="99999" />',
    '<layer name="x" zorder.mobile="9999" />',
    '<cms_branding logo="x" />',
    '<include url="https://evil.test/x.xml" />',
    '</krpano><krpano>',
  ])('XML nâng cao bị bỏ khi động tới logo: %s', (advancedXml) => {
    const built = build({ ...fullTour(), advancedXml })
    expect(hasErrors(built.issues)).toBe(true)
    expect(built.file('advanced.xml')).toBe('')
    expect(built.file('index.xml')).not.toContain('advanced.xml')
    expect(hasLogo(built)).toBe(true)
  })

  it('validateXml từ chối skin cố tắt logo', () => {
    expect(hasErrors(validateXml(skin('hostile'), { context: 'skin' }))).toBe(true)
  })
})

describe('dữ liệu không trọn vẹn', () => {
  it('bỏ liên kết tới scene đã tắt', () => {
    const { file, issues } = build(tourWith([image({ action: { type: 'loadScene', sceneId: uuid('5ce00009', 9) } })]))
    expect(issues).toMatchObject([{ severity: 'warning', code: 'MISSING_SCENE', hotspotId: uuid('a0000009', 1) }])
    expect(hotspotLine(file('tour.xml'))).not.toContain('onclick')
  })

  it('kiểu hotspot đã xóa thì dùng kiểu mặc định', () => {
    const { file, issues } = build(tourWith([image({ styleId: uuid('57000000', 9) })]))
    expect(issues).toMatchObject([{ code: 'MISSING_STYLE' }])
    expect(hotspotLine(file('tour.xml'))).toContain('style="cms_hotspot_default"')
  })

  it('scene bắt đầu không còn, tour không có scene', () => {
    const doc = fullTour()
    doc.project.startSceneId = uuid('5ce00009', 9)
    expect(build(doc).issues).toMatchObject([{ code: 'MISSING_START_SCENE' }])
    expect(build(doc).file('index.xml')).toContain(sceneName(doc.scenes[0]!.id))
    doc.scenes = []
    expect(build(doc).issues).toContainEqual(expect.objectContaining({ severity: 'error', code: 'NO_SCENE' }))
  })

  it('chưa dịch thì dùng ngôn ngữ mặc định', () => {
    const doc = tourWith([])
    doc.scenes[0]!.name = { vi: 'Phòng', en: ' ' }
    expect(build(doc).file('tour.xml').match(/="Phòng"/g)).toHaveLength(3)
  })

  it('XML nâng cao của scene báo đúng scene và dòng', () => {
    const doc = tourWith([])
    doc.scenes[0]!.advancedXml = '<layer name="a" />\n<view\n  fov="20" />'
    const { file, issues } = build(doc)
    expect(issues).toMatchObject([{ severity: 'error', code: 'OVERRIDES_GENERATED', line: 3, sceneId: doc.scenes[0]!.id }])
    expect(file('tour.xml')).not.toContain('fov="20"')
  })

  it('thuộc tính nâng cao không ghi đè phần tự sinh', () => {
    const attributes = { ath: '5', name: 'x', STYLE: 'x', 'x"y': '1', nope: '1', cms_animation: 'x', onclick: 'removelayer(cms_brand)' }
    const { file, issues } = build(tourWith([image({ advancedXmlAttributes: { ...attributes, zoom: 'true', onloaded: 'trace(1);' } })]))
    expect(issues.map((i) => i.code)).toEqual([
      'OVERRIDES_GENERATED', 'OVERRIDES_GENERATED', 'OVERRIDES_GENERATED', 'UNKNOWN_ATTRIBUTE', 'UNKNOWN_ATTRIBUTE',
      'UNKNOWN_ATTRIBUTE', 'PROTECTED_BRANDING',
    ])
    expect(hotspotLine(file('tour.xml'))).toMatch(/ath="0" .*zoom="true" onloaded="trace\(1\);" \/>$/)
  })

  it('trùng id thì báo lỗi thay vì mất dữ liệu', () => {
    expect(() => build(tourWith([image(), image()]))).toThrow(/Trùng id hotspot/)
  })
})

it('kiểu hotspot không biến chữ thành ảnh', () => {
  const doc = tourWith([{ id: uuid('a0000009', 1), type: 'text', ath: 0, atv: 0, text: both('x'), styleId: uuid('57000000', 1) }])
  const line = hotspotLine(build(doc).file('tour.xml'))
  expect(line).toContain('scale="0.8"')
  expect(line).not.toMatch(/style=|url=/)
})

it('bản đồ Google cần API key, và key không vào data.json', () => {
  const doc = fullTour()
  doc.plugins.map = { provider: 'google', apiKey: 'AIza-test_1' }
  const ok = build(doc)
  expect(ok.file('tour.xml')).toContain('url="%VIEWER%/plugins/googlemaps.js" key="AIza-test_1"')
  expect(ok.file('data.json')).not.toContain('AIza')
  doc.plugins.map = { provider: 'google' }
  expect(build(doc).issues).toMatchObject([{ code: 'MISSING_API_KEY' }])
  expect(build(doc).file('tour.xml')).not.toContain('cms_map"')
})

it('100 scene x 30 hotspot dưới 1 giây', () => {
  const doc = fullTour()
  const template = doc.scenes[0]!
  const ids = Array.from({ length: 100 }, (_, i) => uuid('5ce0000a', i))
  doc.scenes = ids.map((id, i) => ({
    ...template,
    id,
    hotspots: Array.from({ length: 30 }, (_, j) => ({
      ...template.hotspots[j % template.hotspots.length]!,
      id: uuid('a000000a', i * 30 + j),
      action: { type: 'loadScene' as const, sceneId: ids[(i + j) % 100]! },
      onOut: undefined,
    })),
  }))
  doc.project.startSceneId = ids[0]!
  doc.menu = []
  // Lấy lần nhanh nhất trong ba: các gói khác test song song có thể chiếm CPU
  const times = [1, 2, 3].map(() => {
    const start = performance.now()
    expect(build(doc).file('tour.xml').match(/<hotspot /g)).toHaveLength(3000)
    return performance.now() - start
  })
  expect(Math.min(...times)).toBeLessThan(1000)
})
