# CMS4VR: Hợp đồng dữ liệu

M01 hiện thực file này bằng Zod trong `packages/contracts`; kiểu TypeScript suy ra bằng `z.infer`. Sau đó chỉ được
**thêm trường tùy chọn**. Ví dụ đầy đủ: [examples/tour-document.json](examples/tour-document.json).

## 1. Kiểu chung

```ts
type Id = string                       // UUID
type LocaleCode = string               // 'vi', 'en', 'ja'...
// vi và en luôn có khóa; chuỗi rỗng nghĩa là chưa dịch (M10 báo thiếu)
type LocalizedString = { vi: string; en: string } & Record<LocaleCode, string>
type SafeUrl = string                  // chỉ http:, https:, mailto:, tel:
type AssetUrl = string                 // đường dẫn tương đối trong bản tour, engine không chấp nhận URL có ký tự % $
interface View { hlookat: number; vlookat: number; fov: number }
```

## 2. TourDocument

Nguồn **duy nhất** để sinh XML, dùng cho cả preview và publish. Chỉ chứa dữ liệu đã lọc: không có license, không có
đường dẫn server, không có `organizationId`.

```ts
interface TourDocument {
  schemaVersion: 1
  project: TourProject
  scenes: SceneDoc[]                   // đã sắp theo thứ tự, chỉ scene đang bật
  menu: MenuNode[]                     // đã trộn menu global + ghi đè của project
  skin: { skinId: Id; versionId: Id; params: Record<string, string | number | boolean> }
  hotspotStyles: HotspotStyle[]
  rooms: RoomInfo[]                    // M10
  plugins: { gyro: boolean; webvr: boolean; radar: boolean; map: { provider: 'none' | 'openstreetmap' | 'google'; apiKey?: string } }
  advancedXml?: string                 // Admin trở lên
}

interface TourProject {
  id: Id
  slug: string
  title: LocalizedString
  description: LocalizedString
  selfService: boolean
  defaultLocale: LocaleCode
  locales: LocaleCode[]                // luôn gồm 'vi', 'en'
  startSceneId: Id
  branding: { logoUrl: AssetUrl; href?: SafeUrl; position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' }
  seo?: { title?: LocalizedString; description?: LocalizedString; ogImageUrl?: AssetUrl; noindex?: boolean }
}

interface SceneDoc {
  id: Id                               // tên trong XML: scene_<id bỏ dấu gạch>
  name: LocalizedString
  categoryIds: Id[]
  thumbUrl: AssetUrl
  previewUrl?: AssetUrl
  image:
    | { type: 'sphere'; url: AssetUrl }
    | { type: 'cube'; url: AssetUrl; multires?: string }   // url có %s %l %v %h; multires = "512,640,1280,2624"
  view: View & { fovmin?: number; fovmax?: number; vlookatmin?: number; vlookatmax?: number }
  mapPosition?: { lat: number; lng: number; heading?: number }
  hotspots: Hotspot[]
  advancedXml?: string                 // Admin trở lên
}

interface MenuNode {
  id: Id
  label: LocalizedString
  icon?: string
  action: HotspotAction | null         // null = nhóm
  children: MenuNode[]                 // tối đa 5 cấp
}

interface RoomInfo {
  id: Id
  kind: 'ROOM' | 'APARTMENT' | 'AMENITY'
  name: LocalizedString
  description: LocalizedString
  price?: { amount: number; currency: string; unit: 'NIGHT' | 'MONTH' | 'TOTAL' }
  areaM2?: number
  capacity?: number
  view?: LocalizedString
  features: LocalizedString[]
  gallery: MediaRef[]
  openingHours?: LocalizedString
  attributes?: Record<string, string>  // loại căn, hướng, trạng thái bán...
}

interface MediaRef { url: AssetUrl; thumbUrl?: AssetUrl; alt?: LocalizedString; type: 'image' | 'video' | 'audio' }
```

## 3. Hotspot và HotspotAction

```ts
interface HotspotBase {
  id: Id                               // tên trong XML: hs_<id bỏ dấu gạch>
  styleId?: Id
  ath: number                          // -180..180
  atv: number                          // -90..90
  scale?: number                       // mặc định 1
  alpha?: number                       // 0..1
  rotate?: number
  distorted?: boolean
  edge?: 'center' | 'top' | 'bottom' | 'left' | 'right' | 'lefttop' | 'righttop' | 'leftbottom' | 'rightbottom'
  animation?: 'none' | 'pulse' | 'bounce' | 'rotate'
  hoverScale?: number
  tooltip?: LocalizedString
  action?: HotspotAction
  onOver?: HotspotAction
  onOut?: HotspotAction
  advancedXmlAttributes?: Record<string, string>   // Admin trở lên, engine kiểm tên thuộc tính
}

type Hotspot = HotspotBase & (
  | { type: 'image'; iconUrl?: AssetUrl; width?: number; height?: number }
  | { type: 'text'; text: LocalizedString; textStyle?: { color?: string; fontSize?: number; background?: string } }
  | { type: 'polygon'; points: { ath: number; atv: number }[]     // >= 3 điểm; ath/atv của base là tâm
      ; fill: { color: string; alpha: number }; border: { color: string; alpha: number; width: number } }
  | { type: 'video'; videoUrl: AssetUrl; posterUrl?: AssetUrl; width: number; height: number; autoplay: boolean; loop: boolean }
  | { type: 'audio'; audioUrl: AssetUrl; iconUrl?: AssetUrl; loop: boolean; volume: number }
)

type HotspotAction =
  | { type: 'loadScene'; sceneId: Id; view?: View; transition?: 'blend' | 'slide' | 'zoom' | 'none' }
  | { type: 'openInfo'; title: LocalizedString; body: LocalizedString }   // body: HTML đã làm sạch ở server
  | { type: 'openPopup'; url: SafeUrl; title?: LocalizedString }
  | { type: 'openGallery'; items: MediaRef[] }
  | { type: 'openUrl'; url: SafeUrl; target: '_blank' | '_top' }
  | { type: 'playMedia'; url: AssetUrl; media: 'video' | 'audio' }
  | { type: 'openRoom'; roomId: Id }
  | { type: 'openForm'; form: 'booking' | 'contact'; roomId?: Id }

interface HotspotStyle {
  id: Id
  name: string
  iconUrl?: AssetUrl
  scale?: number
  edge?: HotspotBase['edge']
  distorted?: boolean
  animation?: HotspotBase['animation']
}
```

## 4. SkinManifest (`skin.json`)

```ts
interface SkinManifest {
  schemaVersion: 1
  slug: string                         // ^[a-z0-9-]{2,50}$
  name: string
  version: string                      // semver
  runtimeApi: 1                        // phiên bản giao diện runtime mà skin dùng
  entry: { xml: 'skin.xml'; css?: 'skin.css'; js?: 'skin.js' }
  thumbnail: string
  params: SkinParam[]
}

type SkinParam = { key: string /* ^[a-z][a-z0-9_]{0,40}$ */; label: LocalizedString; group?: LocalizedString } & (
  | { type: 'color'; default: string }                         // #RRGGBB
  | { type: 'boolean'; default: boolean }
  | { type: 'number'; default: number; min: number; max: number; step?: number }
  | { type: 'enum'; default: string; options: { value: string; label: LocalizedString }[] }  // font, bộ icon, vị trí
  | { type: 'image'; default: string | null }                  // media id
  | { type: 'text'; default: string; maxLength: number }       // chữ thuần; bị từ chối nếu bắt đầu bằng calc: get: data: link:
)
```

Thứ tự ghép giá trị: `default` trong manifest → `project.skinParams`. Giá trị sai kiểu hoặc khóa lạ bị từ chối.
`image`: giá trị của project là media id, chuỗi rỗng nghĩa là bỏ ảnh; `default` là `null` hoặc file `assets/…` trong gói.
`SkinVersion.files`: đường dẫn → chuỗi (file chữ) hoặc `{ "base64": "…" }` (file nhị phân).

## 5. Quy ước REST

- Tiền tố `/api/v1`. JSON, `camelCase`. Xác thực `Authorization: Bearer <access token>`; refresh token trong cookie httpOnly.
- Lỗi: `{ "error": { "code": "QUOTA_EXCEEDED", "message": "...", "details": [{ "path": "title.vi", "message": "..." }] } }`.
  Mã: `VALIDATION_FAILED` 400, `UNAUTHENTICATED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `VERSION_CONFLICT` 409,
  `IN_USE` 409, `QUOTA_EXCEEDED` 422, `RATE_LIMITED` 429, `INTERNAL` 500.
- Bản ghi của tổ chức khác trả **404**, không phải 403 (không tiết lộ tồn tại). Thiếu quyền theo role trả 403.
- Phân trang: `?page=1&pageSize=20&sort=-createdAt&q=` → `{ "items": [], "page": 1, "pageSize": 20, "total": 0 }`. `pageSize` ≤ 100.
- Khóa lạc quan: bản ghi có `revision`; `PATCH` gửi `revision`, lệch thì `VERSION_CONFLICT`.
- Staff chọn tổ chức bằng `?organizationId=`; Client bị **bỏ qua** tham số này, luôn lấy theo tài khoản.

| Module | Endpoint |
|---|---|
| M01 | `POST /auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/accept-invite`; `GET /auth/me`; CRUD `/organizations`, `/users`; `POST /users/invite` |
| M02 | CRUD `/media`; `POST /media/uploads`, `PUT /media/uploads/:id/parts/:n`, `POST /media/uploads/:id/complete`; `POST /media/:id/reprocess`; CRUD `/media-folders` |
| M03 | (không có) |
| M04 | `GET/POST /skins`; `GET/PATCH/DELETE /skins/:id`; `POST /skins/:id/clone`; `GET /skins/:id/params`; `GET /skins/:id/files`, `GET /skins/:id/thumbnail`; `GET/PUT/DELETE /skins/:id/files/*` (nội dung thô, `application/octet-stream`); `GET/POST /skins/:id/versions`, `POST /skins/:id/versions/:v/restore`; `POST /skins/import`, `GET /skins/:id/export` |
| M05 | CRUD `/projects`; `POST /projects/:id/duplicate`; `PUT /projects/:id/members`; `PUT /projects/:id/skin`; CRUD `/projects/:id/scenes`, `PUT /projects/:id/scenes/order`; `GET /projects/:id/document`; `POST /projects/:id/preview-token`; `GET/PUT /projects/:id/advanced-xml`, `GET /projects/:id/generated-xml` |
| M06 | CRUD `/categories`, `/menus`; `PUT /menus/:id/items` (cả cây) |
| M07 | CRUD `/scenes/:sceneId/hotspots`, `PUT /scenes/:sceneId/hotspots/batch`; CRUD `/projects/:id/hotspot-styles` |
| M08 | dùng API của M04, M05 |
| M09 | `POST /projects/:id/publish`, `GET /projects/:id/versions`, `POST /projects/:id/versions/:v/activate`, `.../restore-draft`, `DELETE .../:v`, `GET .../:v/export.zip`; `PUT /projects/:id/access` (domain nhúng) |
| M10 | CRUD `/projects/:id/rooms`, `/projects/:id/forms`; `GET/PATCH /leads`, `GET /leads/export.csv`; công khai `POST /public/tours/:slug/leads` |
| M11 | công khai `POST /public/events`; `GET /analytics/overview`, `GET /analytics/projects/:id` |

## 6. Ma trận quyền

SA = Super Admin, AD = Admin, ED = Editor, CL = Client.
✔ được; `g` chỉ project được gán; `o` chỉ trong organization của mình; `gv` được gán quyền xem là đủ; ✖ không.
Client cũng cần được gán vào project (quyền `VIEW` hoặc `EDIT`), trừ project do chính họ tạo (tự nhận `EDIT`).

| Thao tác | SA | AD | ED | CL |
|---|---|---|---|---|
| Quản lý Super Admin, Admin | ✔ | ✖ | ✖ | ✖ |
| Quản lý Editor, Client, organization, hạn mức | ✔ | ✔ | ✖ | ✖ |
| Xem audit log | ✔ | ✔ | ✖ | ✖ |
| Tạo project | ✔ | ✔ | ✖ | o (theo hạn mức) |
| Xem project, preview | ✔ | ✔ | gv | o + gv |
| Sửa project, scene, hotspot, menu, phòng | ✔ | ✔ | g | o + g (EDIT) |
| Publish, quay về phiên bản cũ | ✔ | ✔ | g | o + g (EDIT) |
| Xóa / lưu trữ project | ✔ | ✔ | ✖ | o (chỉ project mình tạo) |
| Gán người dùng vào project | ✔ | ✔ | ✖ | ✖ |
| Media: xem, tải lên, xóa | ✔ | ✔ | organization của project được gán | o |
| Chọn skin, chỉnh tham số bằng form | ✔ | ✔ | g | o + g (EDIT) |
| Xem/sửa mã skin, clone, nhập/xuất skin | ✔ | ✔ | ✖ | ✖ |
| XML nâng cao (xem và sửa), XML đã sinh, plugin bằng mã | ✔ | ✔ | ✖ | ✖ |
| Danh mục, menu global | ✔ | ✔ | xem | xem |
| Xuất ZIP (chỉ tour không `selfService`) | ✔ | ✔ | ✖ | ✖ |
| Vị trí logo nhà cung cấp (trong phương án định sẵn) | ✔ | ✔ | g | o + g (EDIT) |
| Gỡ logo nhà cung cấp khỏi tour `selfService` | ✖ | ✖ | ✖ | ✖ |
| Xem, xử lý lead; xuất CSV | ✔ | ✔ | g | o + g |
| Analytics | ✔ | ✔ | g | o + g |
| Cấu hình hệ thống (SMTP, storage, domain) | ✔ | ✖ | ✖ | ✖ |
| Xem license / đường dẫn KRPano qua API | ✖ | ✖ | ✖ | ✖ |

`selfService` bật (và không tắt được) khi: Client tạo project, hoặc một Client được gán quyền `EDIT`.

## 7. Giao tiếp admin ↔ preview (`postMessage`)

Mọi thông điệp: `{ source: 'cms4vr', v: 1, type, requestId?, payload }`. Hai phía kiểm `event.origin` và gửi với
`targetOrigin` cụ thể.

| Admin → viewer | Viewer → admin |
|---|---|
| `loadDocument`, `loadScene`, `setView`, `getView`, `setSkinParams`, `upsertHotspot`, `removeHotspot`, `setEditorMode`, `select` | `ready`, `sceneChanged`, `view`, `pointer {ath, atv}`, `hotspotMoved` (khi thả chuột), `hotspotSelected`, `error` |

## 8. Runtime cho skin (`runtimeApi: 1`)

`window.cms4vr` trong trang viewer; skin chỉ dùng giao diện này.

Mô tả từng lệnh: [skins/README.md](../skins/README.md). Kiểu đầy đủ kèm chú thích: `packages/contracts/src/skin.ts`.

```ts
interface SkinRuntime {
  root: HTMLElement                    // nơi skin.js gắn DOM
  getProject(): { title: string; description: string }
  getScenes(): { id: Id; name: string; thumbUrl: string; categoryIds: Id[] }[]
  getScene(): Id | null
  getMenu(): MenuNode[]
  getLocale(): LocaleCode
  getLocales(): LocaleCode[]
  setLocale(code: LocaleCode): void
  text(value: LocalizedString): string
  getSettings(): Record<string, string | number | boolean | null>
  getFeatures(): { gyro: boolean; webvr: boolean; radar: boolean; map: boolean; fullscreen: boolean }
  loadScene(id: Id, view?: View): void
  run(action: HotspotAction): void     // popup, gallery, form, URL, media
  zoom(steps: number): void
  toggleFullscreen(): void
  toggleGyro(): void
  enterVr(): void
  setMap(placement: MapPlacement | null): void
  getShareUrl(): string
  callSkinAction(name: `skin_${string}`): void
  on(event: 'ready' | 'sceneChange' | 'localeChange' | 'settingsChange' | 'featuresChange', handler: (value: string) => void): () => void
}
```

Trang chứa viewer khởi động bằng `cms4vrStart(options)` ([packages/skin-engine](../packages/skin-engine/README.md)); XML gọi `cms4vr.hotspot(name, event?)`.
