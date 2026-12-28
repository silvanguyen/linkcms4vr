import type { Id } from '@cms4vr/contracts'

const hex = (id: Id) => id.replaceAll('-', '').toLowerCase()

export const sceneName = (id: Id): string => `scene_${hex(id)}`
export const hotspotName = (id: Id): string => `hs_${hex(id)}`
export const hotspotStyleName = (id: Id): string => `cms_style_${hex(id)}`
export const sceneTitleKey = (id: Id): string => `s_${hex(id)}`
export const hotspotTextKey = (id: Id): string => `h_${hex(id)}`
export const hotspotTooltipKey = (id: Id): string => `t_${hex(id)}`

export const DEFAULT_STYLE = 'cms_hotspot_default'
export const BRAND_LAYER = 'cms_brand'
/** Lớp cao nhất, chỉ dành cho logo nhà cung cấp */
export const BRAND_ZORDER = 9999

/** Tên do engine giữ: skin và XML nâng cao không được khai báo phần tử mang các tên này */
export const isReservedName = (name: string): boolean => /^(cms_|scene_[0-9a-f]{32}$|hs_[0-9a-f]{32}$)/i.test(name)
export const isReservedKey = (key: string): boolean => /^[sht]_[0-9a-f]{32}$/i.test(key)
