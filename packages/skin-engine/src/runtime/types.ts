import type { HotspotAction, SkinRuntime, SkinSettings } from '@cms4vr/contracts'
import type { TourData } from '@cms4vr/krpano-engine'

/** Phần giao diện KRPano mà runtime dùng (https://krpano.com/docu/js/) */
export interface Krpano {
  get(path: string): unknown
  set(path: string, value: unknown): void
  call(action: string): void
  events: { addListener(event: string, callback: () => void): void }
}

export interface KrpanoElement {
  name: string
  [attribute: string]: unknown
}

export type FormAction = Extract<HotspotAction, { type: 'openForm' }>

export interface DialogOptions {
  title: string
  /** Thêm class `cms-dialog--<kind>` */
  kind: string
  body: Node
  onClose?: () => void
}
export interface DialogHandle {
  element: HTMLDialogElement
  close(): void
}

export interface StartOptions {
  /** Phần tử bọc cả viewer lẫn skin; là phần được mở toàn màn hình */
  container: HTMLElement
  /** `embedpano` của KRPano */
  embed: (params: Record<string, unknown>) => void
  /** Mặc định "index.xml"; null khi trang tự nạp XML từ chuỗi trong `onKrpano` */
  xml?: string | null
  /** Nội dung data.json do buildTour sinh */
  data: TourData
  /** Nội dung settings.json do resolveSkin sinh */
  settings: SkinSettings
  /** URL của skin.js; bỏ trống nếu skin không có */
  skinScript?: string
  /** Mặc định là URL hiện tại bỏ query. Trang preview nên truyền link đã publish. */
  shareUrl?: string
  /** M10 gắn form thật. Chưa có thì runtime hiện thông báo. */
  openForm?: (action: FormAction, tools: { runtime: SkinRuntime; openDialog(options: DialogOptions): DialogHandle }) => void
  onKrpano?: (krpano: Krpano) => void
  onError?: (message: string) => void
}

/** Dành cho trang chứa viewer, skin không thấy */
export interface TourController {
  runtime: SkinRuntime
  /** Đổi tham số skin ngay, không nạp lại trang. `css` là nội dung settings.css */
  updateSettings(settings: SkinSettings, css: string): void
  /** Gọi sau khi thêm hay sửa hotspot lúc đang chạy */
  refreshHotspots(): void
}
