import type { HotspotAction, MediaRef, MenuNode, TourDocument } from '@cms4vr/contracts'
import type { AssetResolver } from './assets'
import { hotspotName, sceneName } from './names'

/** Nội dung data.json: phần runtime của viewer và skin cần mà không đưa vào XML */
export interface TourData {
  schemaVersion: 1
  project: Pick<TourDocument['project'], 'id' | 'slug' | 'title' | 'description' | 'defaultLocale' | 'locales' | 'startSceneId'>
  scenes: (Pick<TourDocument['scenes'][number], 'id' | 'name' | 'categoryIds' | 'thumbUrl' | 'mapPosition'> & { xmlName: string })[]
  menu: MenuNode[]
  rooms: TourDocument['rooms']
  /** Khóa là tên hotspot trong XML, đúng giá trị `get(name)` gửi cho `cms4vr.hotspot(name, event?)` */
  hotspots: Record<string, { action?: HotspotAction; onOver?: HotspotAction; onOut?: HotspotAction }>
  plugins: { gyro: boolean; webvr: boolean; radar: boolean; map: TourDocument['plugins']['map']['provider'] }
}

export function tourData(doc: TourDocument, asset: AssetResolver): TourData {
  const media = (m: MediaRef): MediaRef => ({ ...m, url: asset(m.url), ...(m.thumbUrl && { thumbUrl: asset(m.thumbUrl) }) })
  const action = (a: HotspotAction): HotspotAction => {
    if (a.type === 'openGallery') return { ...a, items: a.items.map(media) }
    if (a.type === 'playMedia') return { ...a, url: asset(a.url) }
    return a
  }
  const menu = (n: MenuNode): MenuNode => ({ ...n, action: n.action && action(n.action), children: n.children.map(menu) })

  const hotspots: TourData['hotspots'] = {}
  for (const scene of doc.scenes) {
    for (const h of scene.hotspots) {
      // loadScene chạy thẳng trong XML
      const entries = (['action', 'onOver', 'onOut'] as const).flatMap((key) => {
        const value = h[key]
        return value && value.type !== 'loadScene' ? [[key, action(value)] as const] : []
      })
      if (entries.length) hotspots[hotspotName(h.id)] = Object.fromEntries(entries)
    }
  }
  const { id, slug, title, description, defaultLocale, locales, startSceneId } = doc.project
  return {
    schemaVersion: 1,
    project: { id, slug, title, description, defaultLocale, locales, startSceneId },
    scenes: doc.scenes.map((s) => ({
      id: s.id,
      xmlName: sceneName(s.id),
      name: s.name,
      categoryIds: s.categoryIds,
      thumbUrl: asset(s.thumbUrl),
      ...(s.mapPosition && { mapPosition: s.mapPosition }),
    })),
    menu: doc.menu.map(menu),
    rooms: doc.rooms.map((r) => ({ ...r, gallery: r.gallery.map(media) })),
    hotspots,
    plugins: {
      gyro: doc.plugins.gyro,
      webvr: doc.plugins.webvr,
      radar: doc.plugins.radar,
      map: doc.plugins.map.provider,
    },
  }
}

/** Escape `<` để nhúng được vào thẻ <script> mà không đóng thẻ sớm */
export const serializeData = (data: TourData): string =>
  `${JSON.stringify(data, null, 2).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')}\n`
