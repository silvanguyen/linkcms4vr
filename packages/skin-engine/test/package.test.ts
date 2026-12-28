import { zipSync } from 'fflate'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { assertSkinPath, encodeSkinFile, LIMITS } from '../src/files'
import { validateSkin, withIdentity } from '../src/package'
import { starterSkin } from '../src/starter'
import { readSkinZip, writeSkinZip } from '../src/zip'
import { issuesOf, minimal } from './helpers'

const text = (s: string) => new TextEncoder().encode(s)
const withFile = (path: string, content: string) => ({ ...minimal(), [path]: content })
const withManifest = (change: (m: { params: object[]; [key: string]: unknown }) => void) => {
  const manifest = JSON.parse(minimal()['skin.json'] as string)
  change(manifest)
  return withFile('skin.json', JSON.stringify(manifest))
}

describe('validateSkin', () => {
  it('Minimal Clean và skin khởi đầu đều hợp lệ', () => {
    expect(validateSkin(minimal()).slug).toBe('minimal-clean')
    expect(validateSkin(starterSkin({ slug: 'moi', name: 'Mới' })).name).toBe('Mới')
  })

  it.each([
    ['layer thiếu tiền tố', '<krpano><layer name="skin_root"><layer name="logo" /></layer></krpano>', 'skin_'],
    ['layer ngoài skin_root', '<krpano><layer name="skin_root" /><layer name="skin_a" /></krpano>', 'skin_root'],
    ['không có skin_root', '<krpano><action name="skin_a">trace(1);</action></krpano>', 'skin_root'],
    ['tự khai skin_settings', '<krpano><skin_settings a="1" /><layer name="skin_root" /></krpano>', 'skin_settings'],
    ['sửa context menu', '<krpano><contextmenu fullscreen="true" /><layer name="skin_root" /></krpano>', 'context menu'],
    ['đụng logo nhà cung cấp', '<krpano><layer name="skin_root" onclick="removelayer(cms_brand);" /></krpano>', 'logo nhà cung cấp'],
    ['include file không có', '<krpano><include url="assets/x.xml" /><layer name="skin_root" /></krpano>', 'assets/x.xml'],
    ['XML hỏng', '<krpano><layer></krpano>', 'skin.xml'],
  ])('từ chối %s', (_, xml, message) => {
    expect(issuesOf(() => validateSkin(withFile('skin.xml', xml))).join('\n')).toContain(message)
  })

  it('từ chối manifest sai', () => {
    const bad = (param: object) => issuesOf(() => validateSkin(withManifest((m) => m.params.push({ label: { vi: 'x', en: 'x' }, ...param }))))
    expect(bad({ key: 'accent', type: 'boolean', default: true }).join()).toContain('bị trùng')
    expect(bad({ key: 'name', type: 'boolean', default: true }).join()).toContain('dành riêng')
    expect(bad({ key: 'n', type: 'number', min: 1, max: 5, default: 9 }).join()).toContain('mặc định sai')
    expect(bad({ key: 'e', type: 'enum', default: 'a;}', options: [{ value: 'a;}', label: { vi: '', en: '' } }] }).join()).toContain('không được phép')
    expect(bad({ key: 'i', type: 'image', default: 'assets/none.png' }).join()).toContain('file có thật')
    expect(issuesOf(() => validateSkin(withManifest((m) => { m.thumbnail = 'assets/a.png' }))).join()).toContain('thumbnail')
    expect(issuesOf(() => validateSkin(withFile('skin.json', '{')))).toHaveLength(1)
  })

  it('withIdentity chỉ đổi slug và tên', () => {
    const clone = withIdentity(minimal(), { slug: 'khach-a', name: 'Khách A' })
    expect(validateSkin(clone)).toEqual({ ...validateSkin(minimal()), slug: 'khach-a', name: 'Khách A' })
  })
})

describe('đường dẫn và nội dung file', () => {
  it('chỉ nhận danh sách cho phép', () => {
    for (const ok of ['skin.xml', 'thumbnail.webp', 'assets/a.png', 'assets/fonts/inter-400.woff2']) expect(() => assertSkinPath(ok)).not.toThrow()
    for (const bad of ['../a.png', 'assets/../skin.js', '/etc/passwd', 'assets\\a.png', 'C:/a.png', 'index.html', 'assets/a.html', 'assets/.env', 'assets/a.php',
      'assets//a.png', 'assets/a.png.', 'settings.css', 'assets/a b.png']) expect(() => assertSkinPath(bad), bad).toThrow()
  })
  it('file chữ phải là UTF-8, file lớn bị từ chối', () => {
    expect(() => encodeSkinFile('skin.js', new Uint8Array([0xff, 0xfe]))).toThrow('UTF-8')
    expect(() => encodeSkinFile('assets/a.png', new Uint8Array(LIMITS.fileBytes + 1))).toThrow('lớn hơn')
  })
})

describe('ZIP', () => {
  it('xuất rồi nhập lại giữ nguyên từng file', () => {
    const files = minimal()
    expect(readSkinZip(writeSkinZip('minimal-clean', files))).toEqual(files)
  })
  it('nhận ZIP không có thư mục bọc và bỏ file rác của macOS', () => {
    expect(readSkinZip(zipSync({ 'skin.css': text('a{}'), '__MACOSX/._skin.css': text('x'), 'assets/a.css': text('b{}') }))).toEqual({
      'skin.css': 'a{}', 'assets/a.css': 'b{}',
    })
  })
  it.each(['../evil.js', 'x/../../evil.js', '/evil.js', 'C:/evil.js', '..\\evil.js', 'assets/evil.exe'])('chặn đường dẫn %s', (name) => {
    expect(() => readSkinZip(zipSync({ 'skin.css': text(''), [name]: text('x') }))).toThrow()
  })
  it('chặn bom nén theo kích thước khai báo', () => {
    const zeros = new Uint8Array(LIMITS.fileBytes - 1)
    expect(() => readSkinZip(zipSync({ 'assets/a.png': new Uint8Array(LIMITS.fileBytes + 1) }))).toThrow('lớn hơn')
    expect(() => readSkinZip(zipSync({ 'assets/a.png': zeros, 'assets/b.png': zeros, 'assets/c.png': zeros }))).toThrow('sau khi giải nén')
  })
  it('khai báo kích thước gian dối không làm phình bộ nhớ', () => {
    const zip = Buffer.from(zipSync({ 'assets/a.png': new Uint8Array(1024 * 1024) }))
    const central = zip.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]))
    zip.writeUInt32LE(10, central + 24)
    const size = (() => {
      try {
        return Buffer.from((readSkinZip(zip)['assets/a.png'] as { base64: string }).base64, 'base64').length
      } catch {
        return 0
      }
    })()
    expect(size).toBeLessThanOrEqual(10)
  })
  it('chặn quá nhiều file và file không phải ZIP', () => {
    expect(() => readSkinZip(zipSync(Object.fromEntries(Array.from({ length: LIMITS.files + 1 }, (_, i) => [`assets/${i}.css`, text('')]))))).toThrow('file')
    expect(() => readSkinZip(text('không phải zip'))).toThrow('ZIP')
  })
})

it('không import từ apps/ hay database', () => {
  const sources = readdirSync(join(__dirname, '../src'), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'))
  expect(sources.length).toBeGreaterThan(10)
  for (const file of sources) {
    const imports = [...readFileSync(join(__dirname, '../src', file), 'utf8').matchAll(/from '([^']+)'/g)].map((m) => m[1]!)
    for (const name of imports) expect(name, file).not.toMatch(/apps\/|@cms4vr\/(db|api|admin|viewer)|prisma/)
  }
})
