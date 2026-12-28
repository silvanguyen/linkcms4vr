import { HexColor, Id, type SkinManifest, type SkinParam } from '@cms4vr/contracts'
import { SkinError, type SkinIssue } from './issues'

export type SkinParamValue = string | number | boolean
export type SkinParamValues = Record<string, SkinParamValue>

/**
 * Chữ do Client nhập luôn được escape ở mọi nơi dùng nó; đây là lớp chặn thêm để mã không vào được database.
 * Bắt: tiền tố KRPano diễn giải, thẻ HTML, khối CSS/JS, URL javascript:, lời gọi action kiểu `loadscene(x);`.
 */
export const looksLikeCode = (text: string): boolean =>
  /^\s*(calc|get|data|link|js):/i.test(text) ||
  /<[a-z!/?]/i.test(text) ||
  /[{}]/.test(text) ||
  /javascript\s*:/i.test(text) ||
  /\w\(.*\)\s*;/.test(text) ||
  // eslint-disable-next-line no-control-regex
  /[\u0000-\u001F\u007F\u2028\u2029]/.test(text)

/** Trả về lý do từ chối, undefined nếu dùng được */
export function paramProblem(param: SkinParam, value: unknown): string | undefined {
  switch (param.type) {
    case 'color':
      return HexColor.safeParse(value).success ? undefined : 'Màu phải có dạng #RRGGBB'
    case 'boolean':
      return typeof value === 'boolean' ? undefined : 'Phải là true hoặc false'
    case 'number':
      if (typeof value !== 'number' || !Number.isFinite(value)) return 'Phải là số'
      return value >= param.min && value <= param.max ? undefined : `Phải từ ${param.min} đến ${param.max}`
    case 'enum':
      return param.options.some((o) => o.value === value) ? undefined : 'Không có lựa chọn này'
    case 'image':
      // Chuỗi rỗng: bỏ ảnh mặc định của skin
      return value === '' || Id.safeParse(value).success ? undefined : 'Phải là id của một ảnh trong Media'
    case 'text':
      if (typeof value !== 'string') return 'Phải là chữ'
      if (value.length > param.maxLength) return `Tối đa ${param.maxLength} ký tự`
      return looksLikeCode(value) ? 'Chỉ nhận chữ thuần, không nhận mã' : undefined
  }
}

/** Kiểm giá trị trước khi lưu vào project. Khóa lạ cũng là lỗi. */
export function checkParams(manifest: SkinManifest, values: Record<string, unknown>): SkinIssue[] {
  const params = new Map(manifest.params.map((p) => [p.key, p]))
  return Object.entries(values).flatMap(([key, value]) => {
    const param = params.get(key)
    const message = param ? paramProblem(param, value) : 'Skin không có tham số này'
    return message ? [{ path: key, message }] : []
  })
}

/**
 * Dùng khi project đổi skin hoặc lên phiên bản mới: giữ những giá trị còn hợp lệ, trả về khóa đã bỏ để báo người dùng.
 */
export function keepValidParams(manifest: SkinManifest, values: SkinParamValues): { params: SkinParamValues; dropped: string[] } {
  const dropped = checkParams(manifest, values).map((i) => i.path)
  return { params: Object.fromEntries(Object.entries(values).filter(([key]) => !dropped.includes(key))), dropped }
}

/** default trong manifest → giá trị riêng của project */
export function mergeParams(manifest: SkinManifest, overrides: Record<string, unknown>): Record<string, SkinParamValue | null> {
  const issues = checkParams(manifest, overrides)
  if (issues.length) throw new SkinError('Tham số skin không hợp lệ', issues)
  const values = overrides as SkinParamValues
  return Object.fromEntries(manifest.params.map((p) => [p.key, Object.hasOwn(values, p.key) ? values[p.key]! : p.default]))
}
