// @vitest-environment happy-dom
import type { HotspotAction, SkinRuntime } from '@cms4vr/contracts'
import type { TourData } from '@cms4vr/krpano-engine'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { safeHtml } from '../src/runtime/dom'
import { start } from '../src/runtime/index'
import type { StartOptions, TourController } from '../src/runtime/types'

const A = '5ce00000-0000-4000-8000-00000000000a'
const B = '5ce00000-0000-4000-8000-00000000000b'
const xmlName = (id: string) => `scene_${id.replaceAll('-', '')}`
const ls = (vi: string, en: string) => ({ vi, en })
const data: TourData = {
  schemaVersion: 1,
  project: { id: A, slug: 'x', title: ls('Khu nghỉ', 'Resort'), description: ls('', ''), defaultLocale: 'vi', locales: ['vi', 'en'], startSceneId: A },
  scenes: [
    { id: A, xmlName: xmlName(A), name: ls('Sảnh', ''), categoryIds: [], thumbUrl: 'a.jpg' },
    { id: B, xmlName: xmlName(B), name: ls('Hồ bơi', 'Pool'), categoryIds: [], thumbUrl: 'b.jpg' },
  ],
  menu: [], rooms: [],
  hotspots: { hs_1: { action: { type: 'openInfo', title: ls('Lễ tân', ''), body: ls('<p>24h</p>', '') } } },
  plugins: { gyro: true, webvr: false, radar: false, map: 'none' },
}

let calls: string[]
let values: Record<string, unknown>
let fire: (event: string) => void
let controller: TourController
let cms: SkinRuntime
const boot = (options: Partial<StartOptions> = {}) => {
  document.body.innerHTML = '<div id="tour"></div>'
  calls = []
  values = {}
  const listeners: Record<string, () => void> = {}
  fire = (event) => listeners[event]?.()
  controller = start({
    container: document.getElementById('tour')!, data, settings: { accent: '#000000', panel_side: 'left', show_menu: true },
    embed: (params) => (params.onready as (k: unknown) => void)({
      get: (path: string) => values[path], set: (path: string, value: unknown) => { values[path] = value },
      call: (action: string) => calls.push(action), events: { addListener: (event: string, fn: () => void) => { listeners[event] = fn } },
    }),
    ...options,
  })
  cms = controller.runtime
}
beforeEach(() => boot())

describe('SkinRuntime', () => {
  it('nhúng viewer với passQueryParameters tắt', () => {
    const embed = vi.fn()
    boot({ embed })
    expect(embed.mock.calls[0]![0]).toMatchObject({ passQueryParameters: false, xml: 'index.xml' })
  })
  it('đổi ngôn ngữ, thiếu bản dịch thì dùng ngôn ngữ mặc định', () => {
    const seen = vi.fn()
    cms.on('localeChange', seen)
    cms.setLocale('en')
    cms.setLocale('fr')
    expect(cms.getScenes().map((s) => s.name)).toEqual(['Sảnh', 'Pool'])
    expect(values.language).toBe('en')
    expect(seen.mock.calls).toEqual([['en']])
  })
  it('báo sceneChange theo id, một lần cho mỗi scene, và hủy đăng ký được', () => {
    const seen = vi.fn()
    const off = cms.on('sceneChange', seen)
    values['xml.scene'] = xmlName(A)
    fire('onnewscene')
    fire('onloadcomplete')
    expect(cms.getScene()).toBe(A)
    off()
    values['xml.scene'] = xmlName(B)
    fire('onnewscene')
    expect(seen.mock.calls).toEqual([[A]])
  })
  it('handler lỗi không chặn handler khác', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const seen = vi.fn()
    cms.on('localeChange', () => { throw new Error('skin hỏng') })
    cms.on('localeChange', seen)
    cms.setLocale('en')
    expect(seen).toHaveBeenCalledOnce()
    log.mockRestore()
  })
  it('chỉ mở scene có trong tour và action skin_ hợp lệ', () => {
    cms.loadScene(B)
    cms.loadScene('5ce00000-0000-4000-8000-0000000000ff')
    cms.callSkinAction('skin_toggle')
    cms.callSkinAction('skin_x(); js(alert(1))' as 'skin_x')
    cms.callSkinAction('openurl' as 'skin_x')
    expect(calls).toEqual([`loadscene(${xmlName(B)}, null, MERGE, BLEND(0.5));`, 'skin_toggle();'])
  })
  it('hotspot mở hộp thoại theo data.json', () => {
    window.cms4vr!.hotspot('hs_1')
    window.cms4vr!.hotspot('khong_co')
    expect(document.querySelectorAll('dialog')).toHaveLength(1)
    expect(document.querySelector('dialog h2')!.textContent).toBe('Lễ tân')
  })
  it('không mở URL nguy hiểm', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    cms.run({ type: 'openUrl', url: 'javascript:alert(1)', target: '_blank' } as HotspotAction)
    cms.run({ type: 'openPopup', url: 'data:text/html,x' } as HotspotAction)
    expect(open).not.toHaveBeenCalled()
    expect(document.querySelector('dialog')).toBeNull()
  })
  it('form do trang chứa viewer cung cấp', () => {
    const openForm = vi.fn()
    boot({ openForm })
    cms.run({ type: 'openForm', form: 'booking' })
    expect(openForm.mock.calls[0]![0]).toEqual({ type: 'openForm', form: 'booking' })
  })
  it('updateSettings đổi data-*, CSS và báo cho skin', () => {
    const seen = vi.fn()
    cms.on('settingsChange', seen)
    controller.updateSettings({ accent: '#FFFFFF', panel_side: 'right' }, ':root{--skin-accent:#FFFFFF}')
    expect((cms.root as HTMLElement).dataset.panelSide).toBe('right')
    expect(document.getElementById('cms4vr-settings')!.textContent).toContain('#FFFFFF')
    expect(seen).toHaveBeenCalledOnce()
  })
})

it('safeHtml bỏ mã, giữ định dạng', () => {
  const div = document.createElement('div')
  div.append(safeHtml('<p onclick="x()">A <b style="color:red">b</b></p><script>x()</script><img src=x onerror=x()><a href="javascript:x()">1</a><a href="https://a.b">2</a><form><i>c</i></form>'))
  expect(div.innerHTML).toBe('<p>A <b>b</b></p><a>1</a><a href="https://a.b" target="_blank" rel="noopener noreferrer">2</a><i>c</i>')
})
