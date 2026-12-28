import type { LocaleCode, LocalizedString } from '@cms4vr/contracts'
import { stripInvalidXmlChars } from './xml'

/**
 * Đưa chữ người dùng về dạng KRPano chỉ có thể hiển thị, không thể diễn giải.
 *
 * Thử trên viewer 1.25: giá trị bắt đầu bằng `calc:`, `get:`, `link:` bị thi hành ngay cả trong <languages>, `data:` đọc nội
 * dung <data>, còn `[b]` là BBCode. Entity số vô hiệu hóa tất cả mà textfield vẫn hiện đúng ký tự gốc.
 */
export function safeText(text: string): string {
  return stripInvalidXmlChars(text)
    .replace(/\r\n?/g, '\n')
    .replace(/[&<>"'`[\]{}:%$|\\]/g, (c) => `&#${c.charCodeAt(0)};`)
    .replace(/\n/g, '<br/>')
}

/** Chuỗi rỗng nghĩa là chưa dịch: dùng ngôn ngữ mặc định, rồi tới bản dịch đầu tiên có nội dung */
export function localize(text: LocalizedString, locale: LocaleCode, fallback: LocaleCode): string {
  const filled = (v: string | undefined) => (v?.trim() ? v : undefined)
  return filled(text[locale]) ?? filled(text[fallback]) ?? Object.values(text).find((v) => v.trim()) ?? ''
}

/** Mã ngôn ngữ trong KRPano: `language` luôn viết thường, tên phần tử không chứa gạch ngang */
export const krpanoLanguage = (locale: LocaleCode): string => locale.toLowerCase().replace('-', '_')

/** Bảng <languages>, dùng chung cho cả tour */
export class Translations {
  private readonly entries = new Map<string, LocalizedString>()

  constructor(
    private readonly locales: LocaleCode[],
    private readonly fallback: LocaleCode,
  ) {}

  /** Trả về giá trị thuộc tính, hoặc undefined khi chuỗi rỗng ở mọi ngôn ngữ */
  add(key: string, text: LocalizedString | undefined): string | undefined {
    if (!text || localize(text, this.fallback, this.fallback) === '') return undefined
    this.entries.set(key, text)
    return `link:language:translate(${key})`
  }

  tables(): { language: string; words: Record<string, string> }[] {
    return this.locales.map((locale) => {
      const words: Record<string, string> = {}
      for (const [key, text] of this.entries) words[key] = safeText(localize(text, locale, this.fallback))
      return { language: krpanoLanguage(locale), words }
    })
  }
}
