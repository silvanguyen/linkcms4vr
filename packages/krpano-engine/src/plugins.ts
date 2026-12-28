import type { TourDocument } from '@cms4vr/contracts'
import { loadSceneAction } from './actions'
import type { BuildIssue } from './issues'
import { sceneName } from './names'
import { el, raw, type XmlElement } from './xml'

const VIEWER_PLUGINS = '%VIEWER%/plugins'

/** Plugin chỉ được nạp; nút bấm, vị trí và lúc hiện bản đồ hay radar là việc của skin */
export function pluginElements(doc: TourDocument, report: (issue: BuildIssue) => void): XmlElement[] {
  const { gyro, webvr, radar, map } = doc.plugins
  const mapped = doc.scenes.filter((s) => s.mapPosition)
  const hasKey = /^[\w-]+$/.test(map.apiKey ?? '')
  if (map.provider === 'google' && !hasKey) {
    report({ severity: 'warning', code: 'MISSING_API_KEY', message: 'Google Maps cần API key hợp lệ, bản đồ bị tắt' })
  }
  const showMap = mapped.length > 0 && (map.provider === 'openstreetmap' || (map.provider === 'google' && hasKey))

  const out: XmlElement[] = [el('cms_features', { gyro, webvr, radar, map: showMap })]
  if (doc.scenes.some((s) => s.hotspots.some((h) => h.type === 'audio'))) {
    out.push(
      el('plugin', { name: 'soundinterface', url: `${VIEWER_PLUGINS}/soundinterface.js`, preload: true, keep: true }),
      el('action', { name: 'cms_toggle_audio', scope: 'local', args: 'loop, volume' }, [
        raw(`\t\tcopy(id, caller.name);
		copy(file, caller.cms_audiourl);
		if(sound[get(id)] AND sound[get(id)].paused === false,
			stopsound(get(id));
		  ,
			playsound(get(id), get(file), get(loop), get(volume));
		);`),
      ]),
    )
  }
  if (gyro) {
    out.push(el('plugin', { name: 'cms_gyro', api: 'gyro', keep: true, url: `${VIEWER_PLUGINS}/gyro2.js`, enabled: false }))
  }
  if (webvr) {
    out.push(
      el('include', { url: `${VIEWER_PLUGINS}/webvr.xml` }),
      // webvr.xml tự vẽ nút vào VR; skin có nút riêng gọi webvr.enterVR()
      // webvr.xml đặt autoalpha="true" rồi tăng alpha, nên riêng visible="false" không đủ
      el('layer', { name: 'webvr_enterbutton', visible: false, autoalpha: false }),
    )
  }
  if (radar) out.push(el('style', { name: 'cms_radar', url: `${VIEWER_PLUGINS}/radar.js`, headingoffset: 0 }))
  if (showMap) out.push(...mapElements(doc, mapped))
  return out
}

function mapElements(doc: TourDocument, mapped: TourDocument['scenes']): XmlElement[] {
  const { map, radar } = doc.plugins
  const google = map.provider === 'google'
  const center = (mapped.find((s) => s.id === doc.project.startSceneId) ?? mapped[0]!).mapPosition!
  const layer = el(
    'layer',
    {
      name: 'cms_map',
      style: google ? undefined : 'krpanomaps',
      url: google ? `${VIEWER_PLUGINS}/googlemaps.js` : undefined,
      key: google ? map.apiKey : undefined,
      keep: true,
      visible: false,
      align: 'rightbottom',
      width: 320,
      height: 220,
      lat: center.lat,
      lng: center.lng,
      zoom: 16,
      onmapready: 'set(layer[cms_map].cms_ready, true); cms_sync_map();',
    },
    [
      ...(radar ? [el('radar', { visible: true, headingoffset: 0 })] : []),
      ...mapped.map((s) =>
        el('spot', {
          name: sceneName(s.id),
          lat: s.mapPosition!.lat,
          lng: s.mapPosition!.lng,
          heading: s.mapPosition!.heading ?? 0,
          onclick: loadSceneAction(s.id),
        }),
      ),
    ],
  )
  return [
    ...(google ? [] : [el('include', { url: `${VIEWER_PLUGINS}/krpanomaps.xml` })]),
    layer,
    el('action', { name: 'cms_sync_map' }, [
      raw('\t\tif(layer[cms_map].cms_ready AND layer[cms_map].spot[get(xml.scene)], layer[cms_map].activatespot(get(xml.scene)));'),
    ]),
    el('events', { name: 'cms_map_events', keep: true, onnewscene: 'cms_sync_map();' }),
  ]
}
