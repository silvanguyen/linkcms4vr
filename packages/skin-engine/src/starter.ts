import type { SkinFiles } from '@cms4vr/contracts'

const THUMBNAIL =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mO8evXqfwAIegN9YyHfZwAAAABJRU5ErkJggg=='

/** Gói tối thiểu chạy được: tên scene và một tham số màu */
export function starterSkin({ slug, name }: { slug: string; name: string }): SkinFiles {
  const manifest = {
    schemaVersion: 1,
    slug,
    name,
    version: '0.1.0',
    runtimeApi: 1,
    entry: { xml: 'skin.xml', css: 'skin.css', js: 'skin.js' },
    thumbnail: 'thumbnail.png',
    params: [{ key: 'accent', label: { vi: 'Màu nhấn', en: 'Accent color' }, type: 'color', default: '#2563EB' }],
  }
  return {
    'skin.json': `${JSON.stringify(manifest, null, 2)}\n`,
    'skin.xml': `<krpano>
	<layer name="skin_root" type="container" keep="true" width="100%" height="100%" bgcapture="false" />
</krpano>
`,
    'skin.css': `.skin-title {
  position: absolute;
  left: 16px;
  bottom: 16px;
  padding: 8px 16px;
  color: #fff;
  background: var(--skin-accent);
}
`,
    'skin.js': `;(() => {
  const { cms4vr } = window
  const title = document.createElement('div')
  title.className = 'skin-title'
  cms4vr.root.append(title)

  const render = () => {
    const scene = cms4vr.getScenes().find((s) => s.id === cms4vr.getScene())
    title.textContent = scene ? scene.name : ''
  }
  cms4vr.on('sceneChange', render)
  cms4vr.on('localeChange', render)
  render()
})()
`,
    'thumbnail.png': { base64: THUMBNAIL },
  }
}
