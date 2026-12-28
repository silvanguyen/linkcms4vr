import { z } from 'zod'

export const Id = z.uuid()
export type Id = z.infer<typeof Id>

export const LocaleCode = z.string().regex(/^[a-z]{2,3}(-[A-Z]{2})?$/)
export type LocaleCode = z.infer<typeof LocaleCode>

/** vi và en luôn có khóa; chuỗi rỗng nghĩa là chưa dịch */
export const LocalizedString = z.object({ vi: z.string(), en: z.string() }).catchall(z.string())
export type LocalizedString = z.infer<typeof LocalizedString>

/** Chỉ http:, https:, mailto:, tel: */
export const SafeUrl = z.string().max(2048).refine((v) => {
  if (!/^(https?:\/\/|mailto:|tel:)/i.test(v)) return false
  try {
    new URL(v)
    return true
  } catch {
    return false
  }
}, 'URL không hợp lệ')
export type SafeUrl = z.infer<typeof SafeUrl>

const isRelativePath = (v: string) =>
  !/^([a-z][a-z0-9+.-]*:|\/|\\)/i.test(v) && !v.split(/[\\/]/).includes('..')

/** Đường dẫn tương đối trong bản tour. Engine không chấp nhận ký tự % và $ */
export const AssetUrl = z
  .string()
  .min(1)
  .max(1024)
  .refine((v) => isRelativePath(v) && !/[%$]/.test(v), 'Đường dẫn asset không hợp lệ')
export type AssetUrl = z.infer<typeof AssetUrl>

/** URL tile: chỉ cho phép placeholder %s %l %v %h của krpano */
export const CubeUrl = z
  .string()
  .min(1)
  .max(1024)
  .refine((v) => isRelativePath(v) && !/[%$]/.test(v.replace(/%[slvh]/g, '')), 'URL tile không hợp lệ')

export const View = z.object({
  hlookat: z.number(),
  vlookat: z.number().min(-90).max(90),
  fov: z.number().min(1).max(179),
})
export type View = z.infer<typeof View>

export const HexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/)
export const Alpha = z.number().min(0).max(1)
export const Ath = z.number().min(-180).max(180)
export const Atv = z.number().min(-90).max(90)
