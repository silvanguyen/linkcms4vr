import type { SkinFiles } from '@cms4vr/contracts'
import { hasErrors, validateXml } from '@cms4vr/krpano-engine'
import { describe, expect, it } from 'vitest'
import { checkParams, keepValidParams } from '../src/params'
import { validateSkin } from '../src/package'
import { resolveSkin } from '../src/resolve'
import { IMAGE, issuesOf, minimal } from './helpers'

const resolve = (params: Record<string, unknown> = {}, files: SkinFiles = minimal(), url: string | undefined = 'media/logo/a.png') => {
  const result = resolveSkin(files, params, { resolveImage: () => url })
  return { ...result, file: (path: string) => result.files.find((f) => f.path === path)?.content as string }
}

describe('resolveSkin', () => {
  it('ghép default với giá trị project, không sửa gói gốc', () => {
    const files = minimal()
    const before = structuredClone(files)
    const { settings, file } = resolve({ accent: '#ff0000', control_position: 'top' }, files)
    expect(settings).toMatchObject({ accent: '#ff0000', control_position: 'top', surface: '#FFFFFF', logo: null })
    expect(file('skin/settings.css')).toContain('--skin-accent: #ff0000;')
    expect(file('skin/skin.xml')).toMatch(/<krpano>\s*<skin_settings [^>]*accent="0xFF0000"/)
    expect(JSON.parse(file('skin/settings.json'))).toEqual(settings)
    expect(files).toEqual(before)
  })

  it('không đưa file chỉ dùng khi soạn vào bản tour', () => {
    expect(resolve().files.map((f) => f.path).sort()).toEqual(['skin/settings.css', 'skin/settings.json', 'skin/skin.css', 'skin/skin.js', 'skin/skin.xml'])
  })

  it('ảnh từ Media: đường dẫn đúng cho XML, CSS và JS', () => {
    const { settings, file } = resolve({ logo: IMAGE })
    expect(settings.logo).toBe('media/logo/a.png')
    expect(file('skin/skin.xml')).toContain('logo="%FIRSTXML%/media/logo/a.png"')
    expect(file('skin/settings.css')).toContain('--skin-logo: url("../media/logo/a.png");')
    expect(resolve({ logo: IMAGE }, minimal(), '/preview/a.png').file('skin/settings.css')).toContain('url("/preview/a.png")')
  })

  it('từ chối ảnh không có hoặc đường dẫn ra ngoài', () => {
    expect(issuesOf(() => resolveSkin(minimal(), { logo: IMAGE }, { resolveImage: () => undefined }))[0]).toContain('Media')
    for (const url of ['https://evil.test/a.png', '//evil.test/a.png', '../a.png', '/a%20b.png']) {
      expect(issuesOf(() => resolve({ logo: IMAGE }, minimal(), url)), url).toHaveLength(1)
    }
  })

  it.each([
    ['thẻ gốc tự đóng', '<krpano/>'],
    ['chú thích chứa <krpano> đứng trước', '<!-- <krpano> -->\n<krpano version="1.25"></krpano>'],
    ['thuộc tính chứa dấu >', '<krpano onstart="if(1 > 0, trace(a));"><layer name="skin_root" /></krpano>'],
  ])('chèn skin_settings đúng chỗ: %s', (_, xml) => {
    const out = resolve({}, { ...minimal(), 'skin.xml': xml }).file('skin/skin.xml')
    expect(validateXml(out).filter((i) => i.code === 'XML_SYNTAX')).toEqual([])
    expect(out.replace(/<!--[\s\S]*?-->/, '')).toMatch(/<krpano[\s\S]*<skin_settings [\s\S]*<\/krpano>/)
  })
})

describe('tham số không được là mã', () => {
  const attacks = [
    'calc:1+1', ' get:version', 'data:x', 'link:language:translate(x)', 'js:alert(1)', '<b>x</b>', '<script>alert(1)</script>', '</style>',
    'a}body{display:none', 'javascript:alert(1)', 'loadscene(x);', 'js(alert(1));', 'a\nb', '\u2028',
  ]
  it.each(attacks)('text từ chối %j', (value) => {
    expect(issuesOf(() => resolve({ welcome_text: value }))).toHaveLength(1)
  })
  it('chữ thường có dấu câu vẫn dùng được và được escape', () => {
    for (const value of ['Chào mừng & "hẹn gặp"', "It's 5 < 6 [b]", 'Gọi (024) 123; mở 24/7', '50% \\ $x']) {
      const { settings, file } = resolve({ welcome_text: value })
      expect(settings.welcome_text).toBe(value)
      const line = file('skin/settings.css').split('\n').find((l) => l.includes('welcome-text'))!
      expect(line).toMatch(/^ {2}--skin-welcome-text: "[^"]*";$/)
      expect(hasErrors(validateXml(file('skin/skin.xml'), { context: 'skin' }))).toBe(false)
      expect(/welcome_text="([^"]*)"/.exec(file('skin/skin.xml'))![1]).not.toMatch(/[<>[\]%$\\]/)
    }
  })

  it.each([
    ['accent', 'red'], ['accent', '#fff'], ['accent', '#FFFFFF;}'], ['accent', 5], ['radius', '5'], ['radius', 99], ['radius', NaN], ['show_menu', 'true'],
    ['show_menu', null], ['font', 'Comic Sans'], ['font', ['sans']], ['logo', 'https://evil.test/x.png'], ['logo', 'assets/x.png'], ['welcome_text', 'x'.repeat(81)],
    ['welcome_text', { vi: 'x' }], ['css', 'body{}'], ['__proto__x', 1], ['constructor', 1],
  ])('từ chối %s = %j', (key, value) => {
    expect(issuesOf(() => resolve({ [key]: value }))).toHaveLength(1)
  })

  it('đổi skin: giữ giá trị còn hợp lệ, báo giá trị đã bỏ', () => {
    const manifest = validateSkin(minimal())
    const { params, dropped } = keepValidParams(manifest, { accent: '#000000', old_key: 1, radius: 999 })
    expect(params).toEqual({ accent: '#000000' })
    expect(dropped).toEqual(['old_key', 'radius'])
    expect(checkParams(manifest, params)).toEqual([])
  })
})
