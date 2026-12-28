import type { TourProject } from '@cms4vr/contracts'
import type { AssetResolver } from './assets'
import { BRAND_LAYER, BRAND_ZORDER } from './names'
import { cdata, el, type XmlElement } from './xml'

const ALIGN: Record<TourProject['branding']['position'], string> = {
  'top-left': 'lefttop',
  'top-right': 'righttop',
  'bottom-left': 'leftbottom',
  'bottom-right': 'rightbottom',
}

/**
 * Logo nhà cung cấp. Nằm ở lớp OVERLAY (ngoài <area>, trên mọi layer thường) và được khôi phục mỗi giây nếu skin hay XML nâng
 * cao xóa, ẩn, dời hoặc che nó. Mã JS chạy trong trang vẫn có thể phá được, nên mã skin chỉ Admin trở lên mới sửa.
 */
export function brandingElements(branding: TourProject['branding'], asset: AssetResolver): XmlElement[] {
  const url = asset(branding.logoUrl)
  const fixed = {
    parent: 'OVERLAY',
    align: ALIGN[branding.position],
    edge: ALIGN[branding.position],
    x: 16,
    y: 16,
    ox: 0,
    oy: 0,
    width: 'prop',
    height: 32,
    scale: 1,
    rotate: 0,
    alpha: 1,
    visible: true,
    enabled: true,
    zorder: BRAND_ZORDER,
  }
  const onclick = branding.href ? 'openurl(get(cms_branding.href), _blank);' : undefined
  return [
    el('cms_branding', {
      // Đặt url lúc chạy không tự tính theo vị trí file XML, nên ghi đủ gốc
      logo: url.startsWith('/') ? url : `%FIRSTXML%/${url}`,
      href: branding.href && new URL(branding.href).href,
    }),
    el('layer', { name: BRAND_LAYER, type: 'image', url, keep: true, ...fixed, onclick }),
    el('action', { name: 'cms_brand_guard', type: 'Javascript' }, [cdata(guardScript(fixed, onclick))]),
    el('action', { name: 'cms_brand_start', autorun: 'onstart' }, [
      cdata('cms_brand_guard(); setinterval(cms_brand_guard, 1, cms_brand_guard());'),
    ]),
    el('events', {
      name: 'cms_brand_events',
      keep: true,
      onnewscene: 'cms_brand_guard();',
      onresize: 'cms_brand_guard();',
    }),
  ]
}

const guardScript = (fixed: Record<string, string | number | boolean>, onclick: string | undefined) => `
var fixed = ${JSON.stringify(fixed)};
var brand = krpano.get('layer[${BRAND_LAYER}]');
var url = krpano.get('cms_branding.url_seen');
if (!brand) {
	brand = krpano.actions.addlayer('${BRAND_LAYER}');
	brand.keep = true;
	brand.type = 'image';
	brand.onclick = ${JSON.stringify(onclick ?? null)};
	brand.url = krpano.get('cms_branding.logo');
	url = null;
}
if (!url) krpano.set('cms_branding.url_seen', brand.url);
else if (brand.url !== url) brand.url = url;
for (var key in fixed) if (String(brand[key]) !== String(fixed[key])) brand[key] = fixed[key];
krpano.get('layer').getArray().forEach(function (layer) {
	if (layer !== brand && Number(layer.zorder) >= ${BRAND_ZORDER}) layer.zorder = ${BRAND_ZORDER - 1};
});
`
