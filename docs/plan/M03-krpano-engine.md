---
id: M03
title: KRPano Engine sinh XML
deps: [M01]
size: M
status: review
updated: 2026-12-28
---

# M03: KRPano Engine sinh XML

> Theo quy trình trong `CLAUDE.md`. Bắt đầu: `node scripts/module.mjs start 03`

## Mục tiêu
Thư viện TypeScript thuần: `TourDocument` → bộ file XML KRPano. Không phụ thuộc database, NestJS hay trình duyệt.

## Phạm vi file
`packages/krpano-engine/`

## Công việc
1. Bộ dựng XML có kiểu, escape đúng cho thuộc tính và CDATA, thụt lề ổn định, output xác định (cùng input ra cùng output).
2. `buildTour(doc, options)` trả về danh sách file `{path, content}`: `index.xml`, `tour.xml`, `branding.xml`, `data.json`, theo
   bảng file và quy tắc an toàn ở `docs/KRPANO.md` mục 7. `tour.xml` không include skin; `index.xml` làm việc đó.
   Chế độ `preview` và `publish` chỉ khác nhau ở đường dẫn asset.
3. Scene: ảnh sphere, cube, multires theo dữ liệu từ `makepano`; view (`hlookat`, `vlookat`, `fov`, giới hạn), thumbnail, preview.
4. Hotspot: image, text, polygon (`<point>`), video, audio; `ath/atv`, scale, alpha, rotate, distorted, edge, tooltip, style.
5. Bộ action có kiểu (`loadscene`, mở popup/gallery/form, URL, phát media) → chuỗi action KRPano. Dữ liệu người dùng không chèn
   được action lạ; URL chỉ cho `http`, `https`, `mailto`, `tel`.
6. Plugin tùy chọn: Gyro2, WebVR, Radar, bản đồ. Đa ngôn ngữ bằng `<languages>` và `translate()`.
7. `validateXml(xml)`: đúng cú pháp, phần tử và thuộc tính đã biết, tham chiếu scene/style tồn tại; lỗi có số dòng.
   Gộp XML nâng cao của người dùng ở điểm chèn cố định, không ghi đè phần tự sinh.
8. Logo nhà cung cấp do **engine** chèn, sau skin và XML nâng cao, cho mọi tour `selfService`. Skin, tham số hay dữ liệu tour không tắt hay che được bằng
   đường chính thức. Vị trí chọn được trong vài phương án định sẵn.
9. README có ví dụ gọi.

## Nghiệm thu
- [ ] Test golden file cho mọi loại scene và hotspot
- [ ] Test chèn mã: tên scene/hotspot chứa `"`, `<`, `]]>`, `;`, `)` đều an toàn
- [ ] Test: tour `selfService` luôn có logo nhà cung cấp với cả ba skin và khi có XML nâng cao
- [ ] Tour 100 scene x 30 hotspot sinh dưới 1 giây
- [ ] Mở output bằng KRPano 1.25 thật (kiểm thủ công): không có cảnh báo trong console
