import { TourDocument, type SceneDoc } from '@cms4vr/contracts'
import { assetResolver } from './assets'
import { brandingElements } from './branding'
import { serializeData, tourData } from './data'
import { hotspotStyleElement, type HotspotContext } from './hotspot'
import { TourBuildError, type BuildIssue } from './issues'
import { DEFAULT_STYLE, sceneName } from './names'
import { pluginElements } from './plugins'
import { sceneElement } from './scene'
import { krpanoLanguage, Translations } from './text'
import { hasErrors, validateXml, type XmlContext } from './validate'
import { el, raw, renderXml, type XmlChild } from './xml'

export interface BuildOptions {
  /**
   * `publish`: đường dẫn asset tương đối với thư mục phiên bản. `preview`: thêm `assetBase` phía trước.
   * Đây là khác biệt duy nhất giữa hai chế độ.
   */
  mode: 'preview' | 'publish'
  /** Chỉ cho preview, cùng host với viewer, kết thúc bằng "/", ví dụ "/preview-assets/" */
  assetBase?: string
  /** Đường dẫn skin so với index.xml, mặc định "skin/skin.xml"; null thì không nạp skin */
  skinUrl?: string | null
  /** Icon của hotspot chưa chọn icon riêng, mặc định "assets/hotspot.png" */
  defaultIconUrl?: string
  /** Tour nội bộ có thể bỏ logo nhà cung cấp. Tour `selfService` luôn có, giá trị này bị bỏ qua */
  branding?: boolean
}

export interface TourFile {
  path: string
  content: string
}
export interface BuildResult {
  files: TourFile[]
  /** Phần đã bị bỏ qua để tour vẫn chạy. Nên chặn publish khi có `severity: 'error'` */
  issues: BuildIssue[]
}

const SKIN_URL = /^(?!.*\.\.)[\w-][\w\-./]*\.xml$/

export function buildTour(input: TourDocument, options: BuildOptions): BuildResult {
  const parsed = TourDocument.safeParse(input)
  if (!parsed.success) {
    const { path, message } = parsed.error.issues[0]!
    throw new TourBuildError(`TourDocument không hợp lệ tại ${path.join('.')}: ${message}`)
  }
  if (options.mode === 'publish' && options.assetBase) throw new TourBuildError('assetBase chỉ dùng cho preview')
  const skinUrl = options.skinUrl === undefined ? 'skin/skin.xml' : options.skinUrl
  if (skinUrl !== null && !SKIN_URL.test(skinUrl)) throw new TourBuildError('skinUrl không hợp lệ')

  const doc = parsed.data
  const { project } = doc
  const asset = assetResolver(options.assetBase ?? '')
  const translations = new Translations(project.locales, project.defaultLocale)
  const sceneIds = new Set(doc.scenes.map((s) => s.id))
  assertUnique('scene', doc.scenes.map((s) => s.id))
  assertUnique('hotspot', doc.scenes.flatMap((s) => s.hotspots.map((h) => h.id)))
  const issues: BuildIssue[] = []
  const report = (issue: BuildIssue) => void issues.push(issue)
  const styles = new Map(doc.hotspotStyles.map((s) => [s.id, s]))
  const sceneNames = doc.scenes.map((s) => sceneName(s.id))

  /** XML nâng cao có lỗi bị bỏ cả đoạn, không cố vá */
  const advanced = (xml: string | undefined, context: XmlContext, sceneId?: SceneDoc['id']): string | undefined => {
    if (!xml?.trim()) return undefined
    const found = validateXml(xml, { context, scenes: sceneNames })
    for (const issue of found) report({ ...issue, ...(sceneId && { sceneId }) })
    return hasErrors(found) ? undefined : xml.trim()
  }

  const scenes = doc.scenes.map((scene) => {
    const ctx: HotspotContext = { scene, asset, translations, styles, hasScene: (id) => sceneIds.has(id), report }
    return sceneElement(ctx, advanced(scene.advancedXml, 'scene', scene.id))
  })
  const projectXml = advanced(doc.advancedXml, 'project')

  const tour = el('krpano', {}, [
    ...translations.tables().map(({ language, words }) => el('languages', { name: language, ...words })),
    ...pluginElements(doc, report),
    el('style', { name: DEFAULT_STYLE, url: asset(options.defaultIconUrl ?? 'assets/hotspot.png'), edge: 'center' }),
    ...doc.hotspotStyles.map((s) => hotspotStyleElement(s, asset)),
    ...scenes,
  ])

  const startScene = sceneIds.has(project.startSceneId) ? project.startSceneId : doc.scenes[0]?.id
  if (!startScene) report({ severity: 'error', code: 'NO_SCENE', message: 'Tour chưa có scene nào đang bật' })
  else if (startScene !== project.startSceneId) {
    report({ severity: 'warning', code: 'MISSING_START_SCENE', message: 'Scene bắt đầu không còn, dùng scene đầu tiên' })
  }

  const include = (url: string) => el('include', { url })
  const index: XmlChild[] = [include('tour.xml')]
  if (skinUrl) index.push(include(skinUrl))
  if (projectXml) index.push(include('advanced.xml'))
  index.push(include('branding.xml'))
  if (startScene) {
    index.push(
      el('action', { name: 'cms_startup', autorun: 'onstart' }, [
        raw(`\t\tif(xml.scene === null, loadscene(${sceneName(startScene)}, null, MERGE));`),
      ]),
    )
  }
  const language = krpanoLanguage(project.defaultLocale)
  const showBranding = project.selfService || options.branding !== false

  const files: TourFile[] = [
    { path: 'index.xml', content: renderXml(el('krpano', { version: '1.25', language, defaultlanguage: language }, index)) },
    { path: 'tour.xml', content: renderXml(tour) },
    ...(projectXml ? [{ path: 'advanced.xml', content: renderXml(el('krpano', {}, [raw(projectXml)])) }] : []),
    {
      path: 'branding.xml',
      content: renderXml(el('krpano', {}, showBranding ? brandingElements(project.branding, asset) : [])),
    },
    { path: 'data.json', content: serializeData(tourData(doc, asset)) },
  ]
  return { files, issues }
}

function assertUnique(kind: string, ids: string[]): void {
  if (new Set(ids).size !== ids.length) throw new TourBuildError(`Trùng id ${kind}`)
}
