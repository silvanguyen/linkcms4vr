# Xây dựng hệ thống CMS4VR – Content Management System chuyên dụng cho Virtual Tour 360° dựa trên nền tảng KRPano

## Mục tiêu

Xây dựng một hệ thống CMS (Content Management System) chuyên biệt cho việc tạo, quản lý và xuất bản Virtual Tour 360° / VR Tour, **dựa trên nền tảng KRPano** (sử dụng KRPano XML, plugins, skin, hotspot engine của KRPano).

Hệ thống ưu tiên sử dụng cho **khách sạn, resort và dự án bất động sản**.  
Yêu cầu quan trọng nhất: **Tách module Skin** ra độc lập để có thể tùy biến & cá nhân hóa giao diện cho từng dự án một cách dễ dàng.

---

## Nền tảng cốt lõi: KRPano

- Toàn bộ Viewer 360° phải chạy trên **KRPano** (sử dụng file `.xml` của KRPano, krpano.js, plugins chính thức).
- Hệ thống CMS sẽ sinh ra và quản lý các file XML của KRPano (tour.xml, scene, hotspot, skin…).
- Hỗ trợ đầy đủ các tính năng mạnh của KRPano: hotspot, plugin, actions, events, multi-resolution, gyro, VR mode, etc.
- Admin có thể chỉnh sửa cấu hình KRPano nâng cao (advanced mode) nếu cần.
- Hỗ trợ cả KRPano License (cần cấu hình license key).

---

## Yêu cầu chức năng chính

### 1. Quản lý Danh mục & Menu

- Tạo / sửa / xóa **Danh mục** (Category).
- Hệ thống **Menu** động, hỗ trợ đa cấp (nested).
- Menu có thể gắn với từng Project hoặc dùng global.
- Menu có thể điều khiển scene transition hoặc mở popup trong KRPano.

### 2. Quản lý Project & Panorama (Scene)

- Mỗi **Project** = 1 Virtual Tour hoàn chỉnh (tương ứng 1 file tour.xml chính của KRPano).
- Thêm / sửa / xóa **Panorama** (Scene):
  - Upload ảnh equirectangular (hỗ trợ multi-resolution / tiles nếu cần).
  - Tự động sinh scene XML cho KRPano.
  - Quản lý thứ tự scene, thumbnail, view mặc định (hlookat, vlookat, fov).
  - Hỗ trợ gán nhiều panorama vào 1 project.
- Preview realtime bằng KRPano ngay trong Admin.

### 3. Hotspot / POI / Marker (Rất mạnh)

- Thêm / sửa / xóa Hotspot trực quan trên ảnh 360° (visual editor).
- Hỗ trợ đầy đủ các loại hotspot của KRPano:
  - `style` + `onclick` / `onover` / `onout`
  - Chuyển scene (loadscene)
  - Mở info / popup / gallery
  - Link URL
  - Video / Audio
  - Form booking / liên hệ (đặc biệt cho khách sạn)
  - Polygon hotspot, textfield hotspot, image hotspot
- Tùy biến mạnh:
  - Vị trí (ath, atv)
  - Scale, alpha, rotation
  - Animation (pulse, bounce, rotate…)
  - Custom icon / style
  - Tooltip, distorted, edge, etc.
- Hỗ trợ chỉnh sửa trực tiếp XML hotspot nâng cao.

### 4. Module Skin (Ưu tiên cao – Tách riêng)

- **Tách hoàn toàn module Skin** khỏi core.
- Mỗi Project có thể chọn 1 Skin riêng hoặc dùng Skin mặc định.
- Chức năng:
  - Thêm Skin mới
  - Clone Skin hiện có để tùy biến
  - Chỉnh sửa Skin (HTML/CSS/JS + KRPano skin XML)
  - Preview Skin realtime
- Skin bao gồm:
  - Control bar, navigation, minimap, radar
  - Loading screen, watermark, logo
  - Gallery, info panel, social share
  - Theme màu sắc, font, icon set
  - Responsive (desktop + mobile + tablet)
- Có sẵn ít nhất 3 Skin mẫu:
  1. Modern Hotel
  2. Luxury Resort
  3. Minimal Clean
- Skin phải tương thích tốt với KRPano skin system (sử dụng `<skin>`, `<layer>`, `<plugin>`…).

### 5. Tính năng chuyên dụng cho Khách sạn & Resort

- Hotspot Booking / Form liên hệ (gửi email hoặc tích hợp API booking).
- Gallery phòng, tiện ích, nhà hàng, spa…
- Hotspot thông tin phòng (giá, diện tích, view, tiện nghi).
- Hỗ trợ đa ngôn ngữ (Việt – Anh là bắt buộc, có thể mở rộng).
- SEO cơ bản (title, description, og:image cho từng tour).
- Analytics đơn giản (lượt xem scene, hotspot click…).
- Password bảo vệ tour (nếu cần).

### 6. Quản lý Media & Xuất bản

- Media Library tập trung (ảnh panorama, icon hotspot, video, audio).
- Hỗ trợ upload local + Cloud (S3 / Cloudinary).
- Xuất bản Project:
  - Generate toàn bộ file KRPano (tour.xml + scenes + skin + assets).
  - Deploy lên thư mục tĩnh hoặc CDN.
  - Có thể embed bằng iframe hoặc link trực tiếp.
- Preview trước khi publish.
- Versioning cơ bản cho Project.

---

## Yêu cầu kỹ thuật

### Tech Stack đề xuất (có thể điều chỉnh nếu hợp lý hơn)

- **Backend**: NestJS (TypeScript) hoặc Laravel
- **Frontend Admin**: Next.js + TypeScript + Tailwind + Shadcn/ui (hoặc Ant Design)
- **Database**: PostgreSQL
- **Viewer**: **KRPano** (core)
- **File storage**: Local + S3-compatible
- **Authentication**: JWT + Role (Super Admin, Admin, Editor, Client)
- **Realtime preview**: Embed KRPano trong Admin panel

### Cấu trúc thư mục đề xuất

```
/cms4vr
  /apps
    /admin                 # Dashboard quản trị
    /viewer                # Trình xem công khai (KRPano)
  /packages
    /core                  # Business logic
    /krpano-engine         # Sinh & quản lý XML KRPano
    /skin-engine           # Module Skin độc lập
    /hotspot-engine        # Quản lý hotspot
    /media                 # Media library
  /skins                   # Thư mục chứa các skin
  /templates               # Template XML KRPano
```

---

## Yêu cầu đặc biệt với KRPano

- Hệ thống phải sinh ra XML sạch, đúng chuẩn KRPano.
- Hỗ trợ KRPano plugins phổ biến (gyro, webvr, googlemaps, radar…).
- Cho phép người dùng nâng cao chỉnh sửa trực tiếp XML (với validation).
- Tối ưu hiệu năng khi có nhiều scene và hotspot.
- Hỗ trợ cả Single Image và Multi-resolution / Cubemap nếu cần.

---

## Quy trình triển khai mong muốn

1. Phân tích & đề xuất kiến trúc chi tiết + cách tích hợp KRPano.
2. Thiết kế database schema.
3. Xây dựng core + authentication.
4. Xây dựng module quản lý Project & Panorama (sinh XML).
5. Xây dựng Hotspot Engine + Visual Editor.
6. Xây dựng **Skin Engine** (tách riêng, quan trọng nhất).
7. Xây dựng Viewer & Publish.
8. Thêm các tính năng khách sạn/resort.
9. Viết documentation và hướng dẫn sử dụng.

### Yêu cầu quan trọng khi triển khai

- Sau mỗi module lớn, dừng lại để tôi review trước khi tiếp tục.
- Code sạch, module hóa cao, dễ bảo trì.
- Ưu tiên trải nghiệm Visual Editor hotspot thật mượt.
- Mọi thứ liên quan đến Skin phải dễ dàng clone và tùy biến.

---

## Bắt đầu

Hãy bắt đầu bằng việc:

1. Đề xuất kiến trúc hệ thống chi tiết.
2. Cách bạn sẽ tích hợp và sinh file KRPano XML.
3. Database schema sơ bộ.
4. Tech stack cuối cùng bạn chọn.
```

---

**Ghi chú sử dụng:**

- File này là Prompt hoàn chỉnh để đưa vào Claude Code (hoặc các AI coding agent khác).
- Có thể copy toàn bộ nội dung từ dòng tiêu đề chính trở đi để sử dụng.
- Nếu cần điều chỉnh thêm (bắt buộc NestJS, multi-tenant, quản lý License KRPano, Visual Editor nâng cao…), hãy yêu cầu cập nhật tiếp.