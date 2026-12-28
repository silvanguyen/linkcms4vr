# CMS4VR: Kiến trúc

Đi kèm: [DATABASE.md](DATABASE.md) · [CONTRACTS.md](CONTRACTS.md) · [KRPANO.md](KRPANO.md)

## 1. Thành phần

```mermaid
flowchart LR
  U[Nhân viên, Client] --> A[apps/admin<br/>Next.js]
  A -->|REST| API[apps/api<br/>NestJS]
  A <-->|iframe + postMessage| V[apps/viewer<br/>origin riêng]
  G[Khách xem tour] --> V
  V -->|lead, sự kiện| API
  API --> DB[(PostgreSQL<br/>+ pg-boss)]
  W[worker<br/>cùng mã với api] --> DB
  W --> KT[krpanotools]
  API --> S[(Storage<br/>local hoặc S3)]
  W --> S
  V --> S
```

| Thành phần | Vai trò |
|---|---|
| `apps/admin` | Giao diện quản trị; chỉ gọi REST, không tự đọc database |
| `apps/api` | Xác thực, phân quyền, nghiệp vụ |
| worker | Entry point thứ hai của `apps/api`: makepano, publish, gửi email/webhook, tổng hợp số liệu. Tách process để không chặn API |
| `apps/viewer` | Server nhỏ: preview, tour đã publish, phục vụ viewer KRPano đã protect |
| `packages/contracts` | Zod schema và kiểu dùng chung |
| `packages/db` | Prisma và lớp truy cập tự lọc theo organization |
| `packages/krpano-engine` | `TourDocument` → XML; nơi duy nhất sinh XML |
| `packages/skin-engine` | Manifest, tham số, `resolveSkin` |
| `packages/hotspot-engine` | Logic editor: hình học, undo/redo, chuyển đổi hotspot |

`packages/core` và `packages/media` trong đề xuất gốc không tách: logic nằm trong module Nest tương ứng.

## 2. Cây thư mục

```
apps/{api,admin,viewer}/
packages/{contracts,db,krpano-engine,skin-engine,hotspot-engine}/
skins/<slug>/{skin.json,skin.xml,skin.css,skin.js,assets/,thumbnail.jpg}
storage/            # dev, gitignore
vendor/krpano/      # gitignore, trỏ bằng KRPANO_DIR
spikes/             # thử nghiệm, không nằm trong workspace
docs/
```

`templates/` trong đề xuất gốc không cần: khuôn XML là code trong `krpano-engine`.

## 3. Origin và phiên đăng nhập

| App | Dev | Production (ví dụ) |
|---|---|---|
| admin | `localhost:${ADMIN_PORT}` | `admin.example.com` |
| api | `localhost:${API_PORT}` | `api.example.com` |
| viewer | `localhost:${VIEWER_PORT}` | `tours.example-view.com` (**domain đăng ký khác**) |

- Viewer chạy mã skin và XML nâng cao nên không được chung cookie với admin/api. Domain khác hẳn, không chỉ subdomain.
- Access token 15 phút giữ trong bộ nhớ; refresh token xoay vòng trong cookie httpOnly, `SameSite=Lax`, chỉ cho đường `/api/v1/auth`.
- CORS của API: admin được gửi cookie; viewer chỉ gọi được `/api/v1/public/*`, không cookie.
- Preview không dùng cookie: token trong URL, sống 10 phút, gắn một project.

## 4. Luồng dữ liệu

```mermaid
sequenceDiagram
  participant A as admin
  participant API
  participant V as viewer (iframe)
  participant W as worker
  A->>API: sửa scene/hotspot (REST)
  A->>V: postMessage upsert/setView (thấy ngay)
  A->>API: POST preview-token
  A->>V: mở /preview/:projectId?token=
  V->>API: lấy TourDocument (token)
  API-->>V: document; viewer gọi engine sinh XML
  A->>API: POST publish
  API->>W: job publish
  W->>W: kiểm tra, chụp TourDocument, engine + skin, mã hóa
  W->>W: ghi thư mục phiên bản, chuyển activeVersionId
```

- **Soạn:** database là nguồn gốc. `TourDocumentService.load(projectId)` là đường duy nhất tạo `TourDocument`.
- **Preview:** sinh XML tức thời, không ghi file. Sửa nhỏ đi qua `postMessage`; đổi cấu trúc thì nạp lại XML trong viewer,
  giữ scene và góc nhìn.
- **Publish:** bất biến `publish/<projectId>/v<number>/` (index.html, XML, skin, data.json, asset nhỏ). Đổi phiên bản chỉ là
  đổi con trỏ, lỗi giữa chừng không ảnh hưởng bản đang chạy.
- **Tile không chép theo phiên bản:** nằm một lần ở `media/<mediaId>/`, bất biến; `MediaUsage` giữ chúng khi còn phiên bản dùng.
  Xuất ZIP mới chép vào gói.
- Viewer phục vụ mọi asset dưới cùng host (`/t/:slug/...`, proxy tới storage/CDN) vì viewer dùng `-noex` và khóa domain.

## 5. Hàng đợi xử lý ảnh

pg-boss trên PostgreSQL. Queue: `media.process`, `publish.build`, `lead.deliver`, `analytics.rollup`, `cleanup`.

- `media.process`: tải gốc về thư mục tạm → `makepano` (mảng tham số, không shell) → đẩy tile lên storage → đọc `<image>` →
  cập nhật `Media`, `derivedBytes`. Đồng thời tối đa `WORKER_CONCURRENCY` (mặc định 2).
- Công bằng: mỗi organization tối đa 1 job đang chạy khi có tổ chức khác đang chờ.
- Retry 2 lần, sau đó FAILED và có nút chạy lại. Lỗi trả cho Client là `errorCode`, không kèm stderr.
- Không có `krpanotools` (CI): ảnh sphere thu nhỏ bằng sharp.

## 6. Phân quyền

Ma trận: [CONTRACTS.md §6](CONTRACTS.md). Thực thi ba lớp:

1. Guard theo role trên controller.
2. Lớp dữ liệu nhận `RequestScope {userId, role, organizationId?}` và tự thêm điều kiện; không truy vấn nghiệp vụ nào ngoài lớp này.
3. Khóa ngoại kép theo `organizationId` trong database.

Response cho Client đi qua schema riêng, không có `advancedXml`, mã skin, `errorDetail`, đường dẫn, license.
Mỗi endpoint mới có test chéo tổ chức.

## 7. Hosting License và bảo vệ tour

- `selfService`: viewer `protect -domain -nolu -noex`, logo nhà cung cấp do engine chèn cuối, không ZIP, không đưa lên hạ tầng khách.
- License: đăng ký cho `krpanotools` trên server lúc triển khai (từ biến môi trường hay file mount), không nằm trong image,
  log, database. Cú pháp `register` tra ở /docu/tools/ khi làm M12.
- DOM overlay của skin (`skin.css/js`) nằm trên canvas nên **có thể** che logo hay context menu. Skin chính thức phải chừa
  góc logo và chỉ phủ toàn màn hình bằng hộp thoại đóng được; Client không sửa được mã. Overlay không hiện trong chế độ VR.

### Chống tải tour về chạy trên máy cá nhân

| Lớp | Chặn được |
|---|---|
| `-domain` | chạy trên tên miền khác |
| `-nolu` | chạy trên `localhost`, `127.0.0.1`, IP mạng LAN |
| XML mã hóa khóa riêng (`selfService`) | đọc lại cấu trúc tour, dùng XML với viewer khác |
| `-noex` | viewer nạp XML, plugin từ nơi khác |

Giới hạn còn lại: ảnh tile vẫn tải được (trình duyệt phải đọc được mới hiển thị); người sửa file `hosts` để tên miền
viewer trỏ về máy mình thì viewer vẫn chạy trên máy đó. Nếu cần chặn cả trường hợp này: protect kèm `-expire` và sinh
lại viewer định kỳ (chưa làm, vì quên sinh lại là mọi tour ngừng chạy).

## 8. Phản biện yêu cầu gốc và kế hoạch

| Điểm | Vấn đề | Chốt |
|---|---|---|
| `<skin>` | Không có trong XML 1.25 | `<include>` + `<layer>` |
| "Skin HTML/CSS/JS" | KRPano layer không style được bằng CSS tùy ý | `skin.xml` cho điều khiển trong canvas; DOM overlay cho gallery, panel, form |
| "Sửa XML trực tiếp" | Sửa đè output sẽ mất khi sinh lại | Chỉ chèn thêm ở điểm cố định |
| Cloudinary | Thêm một tích hợp chưa cần | Sau, qua storage adapter |
| Publish chép cả tile | Tốn gấp bội dung lượng | Tile dùng chung theo media |
| Protect demo để thử | Bản demo không chặn gì | Test khóa domain cần máy có license |
| pg-boss thay Redis | Hợp lý với tải dự kiến | Giữ |

## 9. Quyết định

Đã chốt (người dùng xác nhận ngày 2026-12-28):

- License đã đăng ký trên máy dev là của công ty, được dùng cho dự án.
- Viewer production dùng domain đăng ký riêng, khác domain admin.
- XML của tour `selfService` được mã hóa khóa riêng khi publish.
- Server production là VPS Linux, có `krpanotools` bản Linux.
- Viewer production protect với `-domain -nolu -noex`: tour tải về không chạy được trên máy cá nhân.
- Không làm tính năng mật khẩu cho tour.

### Câu hỏi gửi krpano GmbH (trước khi mở cho khách)

1. Mô hình SaaS: khách của chúng tôi tự tạo tour trên nền tảng của chúng tôi. Hosting License cộng license thường có đủ không?
2. Một Hosting License dùng được cho mấy domain, và môi trường staging, preview, máy dev có cần thêm gì?
3. Chạy `krpanotools` đã đăng ký trong container trên server (nhiều instance) có được phép không?
4. Tour do nhân viên chúng tôi làm, giao khách file ZIP tự host: license thường đủ chưa? Khách được xem tour đó trong CMS thì sao?
5. "Logo không gỡ được" là một layer logo trong viewer có đạt không? Khách đại lý dùng logo của họ (đại lý là "provider") được không?

## 10. Đối chiếu yêu cầu gốc với module

| Yêu cầu | Module |
|---|---|
| Viewer chạy trên KRPano; sinh và quản lý XML | M03, M09 |
| Plugin, actions, events, multires, gyro, VR | M03 (sinh), M02 (tile), M05 (bật/tắt) |
| Plugin radar, bản đồ (googlemaps) | M03, M04 (hiển thị) |
| Single image và multires/cubemap | M02, M03 |
| Sửa cấu hình nâng cao, XML có validation | M03, M05, M07 |
| License key | M01 (env), M02, M09, M12 |
| Danh mục, menu đa cấp, menu global/theo project, điều khiển scene/popup | M06 |
| Project, scene: thêm/sửa/xóa, thứ tự, thumbnail, view mặc định | M05 |
| Upload equirectangular, tile, tự sinh scene XML | M02, M03, M05 |
| Preview realtime trong admin | M05 |
| Visual editor hotspot, mọi loại và thuộc tính, tooltip, animation, XML hotspot | M07 (soạn), M03 (sinh) |
| Hotspot video/audio, polygon, text, image, URL, info, gallery | M07, M03 |
| Hotspot form booking/liên hệ; email, API booking | M07 (cấu hình), M10 |
| Skin tách riêng, chọn theo project, mặc định | M04, M05 |
| Thêm, clone, sửa HTML/CSS/JS/XML, preview skin | M04, M08 |
| Control bar, navigation, loading, watermark, logo, gallery, info panel, share, theme, font, icon, responsive | M04, M08 |
| Minimap, radar | M04 |
| Ba skin mẫu | M04 (Minimal Clean), M08 (Modern Hotel, Luxury Resort) |
| Gallery phòng, tiện ích; hotspot thông tin phòng | M10 |
| Đa ngôn ngữ vi/en, mở rộng được | M03, M10 |
| SEO | M09 |
| Password bảo vệ tour ("nếu cần") | Bỏ, người dùng quyết định ngày 2026-12-28 |
| Analytics | M11 |
| Media library, local và S3 | M02 |
| Cloudinary | Hoãn: thiết kế adapter ở M02, ghi ở M12 |
| Publish, CDN, iframe, link, preview trước publish, versioning | M09 |
| Auth JWT, 4 role | M01 |
| Cấu trúc monorepo, tech stack | M01 |
| Tối ưu hiệu năng nhiều scene/hotspot | M03, M07, M12 |
| Tài liệu hướng dẫn | M12 |
| Dừng review sau mỗi module | Quy trình trong `CLAUDE.md` |
