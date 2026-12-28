import { hotspotElement, type HotspotContext } from './hotspot'
import { sceneName, sceneTitleKey } from './names'
import { el, raw, type XmlChild, type XmlElement } from './xml'

/** `advancedXml` là đoạn đã qua kiểm tra; luôn nằm cuối scene */
export function sceneElement(ctx: HotspotContext, advancedXml: string | undefined): XmlElement {
  const { scene, asset, translations } = ctx
  const { image, view, mapPosition } = scene
  const children: XmlChild[] = [
    el('view', {
      hlookat: view.hlookat,
      vlookat: view.vlookat,
      fovtype: 'MFOV',
      fov: view.fov,
      fovmin: view.fovmin,
      fovmax: view.fovmax,
      vlookatmin: view.vlookatmin,
      vlookatmax: view.vlookatmax,
      limitview: 'auto',
    }),
  ]
  if (scene.previewUrl) children.push(el('preview', { url: asset(scene.previewUrl) }))
  children.push(
    el('image', {}, [
      image.type === 'cube'
        ? el('cube', { url: asset(image.url), multires: image.multires })
        : el('sphere', { url: asset(image.url) }),
    ]),
  )
  for (const hotspot of scene.hotspots) children.push(hotspotElement(hotspot, ctx))
  if (advancedXml) children.push(raw(advancedXml))
  return el(
    'scene',
    {
      name: sceneName(scene.id),
      title: translations.add(sceneTitleKey(scene.id), scene.name),
      thumburl: asset(scene.thumbUrl),
      cms_lat: mapPosition?.lat,
      cms_lng: mapPosition?.lng,
      cms_heading: mapPosition?.heading,
    },
    children,
  )
}
