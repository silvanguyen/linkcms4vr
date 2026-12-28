/** Tên phần tử và thuộc tính KRPano 1.25 (https://krpano.com/docu/xml/), viết thường vì KRPano không phân biệt hoa thường. */
const words = (text: string) => text.trim().split(/\s+/)

const ELEMENT = words(`
  name type url keep preload style cssclass cssstyle parent childorder zorder enablechildren scalechildren maskchildren
  enabled capture capturewheel capturefocus cursor nativecontextmenu tabindex visible alpha autoalpha
  edge ox oy width height minwidth maxwidth minheight maxheight autowidth autoheight scalemode scale scalex scaley rotate gridfit
  crop onovercrop ondowncrop scale9grid childmargin
  bg bgcolor bgalpha bgborder bgbordermode bgborderblend bgroundedge bgshadow bgcapture
  colorize colormatrix brightness contrast saturate hue invert sepia`)
const TEXTFIELD = words(`
  text html template rawhtml css txtshadow textalign padding trimwhitespace wordwrap ellipsis interactive selectable editable
  editenterkey htmllinkcolor htmlautosize htmloverflow oversampling mipmapping vcenter autosize`)
const LAYER_ONLY = words(`
  flowchildren flowchildrenexpand flow flowexpand flowoverflow flowspacing childflowspacing safearea align x y gpu
  bgbrightness bgcontrast bgsaturate bghue bginvert bgsepia bgblur blur dropshadow krpanobgcolor iframeurl`)
const HOTSPOT_ONLY = words(`
  ath atv depth prealign torigin tx ty tz rotationorder rx ry rz oref twosided skewx skewy zoom distorted zoomscalebase flying
  scaleflying camroll renderer premultipliedalpha depthbuffer depthwrite depthoffset blendmode behindcolormatrix alphachannel
  alphahittest stereo chromakey zorder2 hittest blending polyline fillcolor fillalpha borderwidth bordercolor borderalpha
  bordergradient borderzoom borderwidth3d subdiv borderhittest svglayer`)

const layer = new Set([...ELEMENT, ...TEXTFIELD, ...LAYER_ONLY])
// tooltip không có sẵn trong KRPano: engine sinh, skin hiển thị
export const HOTSPOT_ATTRIBUTES: ReadonlySet<string> = new Set([...ELEMENT, ...TEXTFIELD, ...HOTSPOT_ONLY, 'tooltip'])

export const VIEW_GENERATED_ATTRIBUTES = [
  'hlookat', 'vlookat', 'fovtype', 'fov', 'fovmin', 'fovmax', 'limitview', 'vlookatmin', 'vlookatmax',
]

/** Giá trị null: phần tử nhận thuộc tính tùy ý (plugin, bảng dịch, dữ liệu tự đặt) */
export const ELEMENTS: ReadonlyMap<string, ReadonlySet<string> | null> = new Map<string, ReadonlySet<string> | null>([
  ['krpano', new Set(words(`
    version onstart basedir bgcolor language defaultlanguage idletime strict usestrictjs showerrors logkey debugmode debugkeys
    debugkeeplog debugjsactions debugjsplugins deprecatedwarnings`))],
  ['include', new Set(['url'])],
  ['image', new Set(words(`
    type style hfov vfov voffset rx ry rz rotationorder ox oy oz objectsize crop stereo stereolabels stereoformat stereooffset
    multiresthreshold baseindex tileoverlap cubelabels cubemapmode cubemapsize frame frames tilesize wraparound prealign`))],
  ['level', new Set(['tiledimagewidth', 'tiledimageheight'])],
  ['preview', new Set(words('type url striporder details'))],
  ['cube', new Set(['url', 'multires'])],
  ['cubestrip', new Set(['url', 'striporder'])],
  ['sphere', new Set(['url', 'multires'])],
  ['cylinder', new Set(['url', 'multires'])],
  ['flat', new Set(['url', 'multires'])],
  ['fisheye', null],
  ['depthmap', null],
  ['model', null],
  ['splats', null],
  ['view', new Set(words(`
    hlookat vlookat camroll fovtype fov hfov vfov dfov mfov nfov sfov fovmin fovmax maxpixelzoom mfovratio distortion
    distortionfovlink stereographic pannini architectural architecturalonlymiddle longexposure limitview hlookatmin hlookatmax
    vlookatmin vlookatmax rx ry tx ty tz ox oy oz`))],
  ['area', new Set(words('mode align x y width height left top right bottom cliplayers'))],
  ['display', null],
  ['control', null],
  ['cursors', null],
  ['autorotate', new Set(words(
    'enabled waittime accel speed horizon tofov off oneroundrange zoomslowdown interruptionevents'))],
  ['languages', null],
  ['plugin', null],
  ['layer', layer],
  ['hotspot', HOTSPOT_ATTRIBUTES],
  ['point', new Set(words('ath atv x y z lat lng'))],
  ['style', new Set([...layer, ...HOTSPOT_ATTRIBUTES, 'relink'])],
  ['events', new Set(['name', 'keep'])],
  ['action', new Set(words('name type scope args autorun protected'))],
  ['contextmenu', null],
  ['item', null],
  ['network', null],
  ['memory', null],
  ['security', null],
  ['data', null],
  ['cssstyles', null],
  ['scene', null],
  ['set', null],
  ['if', new Set(['check'])],
  ['debug', null],
  ['spot', null],
  ['spotstyle', null],
  ['radar', null],
])

/** Phần tử tham số tự đặt như <skin_settings> */
export const isCustomElement = (name: string): boolean => /^(skin_|cms_|krpanomaps_)/.test(name)

const COMMON = new Set(['name', 'if', 'devices', 'style'])
/** `attr` đã viết thường; phần sau dấu chấm là bộ lọc thiết bị, .addevent, .onchange... */
export function isKnownAttribute(allowed: ReadonlySet<string>, attr: string): boolean {
  const base = attr.split('.')[0]!
  return allowed.has(base) || COMMON.has(base) || /^on[a-z]+$/.test(base) || /^(skin_|cms_)/.test(base)
}
