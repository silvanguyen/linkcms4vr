---
id: M04
title: Skin Engine
deps: [M01]
size: L
status: review
updated: 2026-12-28
---

# M04: Skin Engine

> Theo quy trình trong `CLAUDE.md`. Bắt đầu: `node scripts/module.mjs start 04`

## Mục tiêu
Module Skin độc lập, **phần quan trọng nhất của dự án**: thêm, clone và tùy biến skin mà không đụng tới core.

## Phạm vi file
`packages/skin-engine/`, `skins/`, `apps/api/src/skin/`

## Công việc
1. Định dạng gói skin: `skins/<slug>/` gồm `skin.json` (manifest), `skin.xml`, `skin.css`, `skin.js`, `assets/`, ảnh thumbnail.
   Manifest khai báo tên, phiên bản, và **schema tham số**: màu, font, bộ icon, logo, vị trí, bật/tắt thành phần.
2. Tách ba lớp: file skin (bố cục) → giá trị mặc định → giá trị riêng của project. Đổi màu hay logo cho một dự án không cần clone skin.
3. `resolveSkin(skin, overrides)` trả về danh sách file để engine publish dùng; tham số đi vào XML qua `<skin_settings>`
   và vào CSS qua biến CSS. Giá trị sai kiểu bị từ chối.
   Tham số do Client nhập nên không được là mã: không nhận CSS, HTML, JS hay action KRPano tự do.
Tuân quy ước `skin_root` và tiền tố `skin_` ở `docs/KRPANO.md` mục 4.
4. Giao diện runtime cho skin (JS, `docs/CONTRACTS.md` mục 8): lấy danh sách scene, menu, ngôn ngữ; mở popup, gallery, form; nghe sự kiện đổi scene.
   Skin chỉ dùng giao diện này. Ghi rõ trong tài liệu.
5. API: danh sách, tạo mới, clone, sửa file, lưu phiên bản và khôi phục, nhập/xuất ZIP (chống zip-slip, giới hạn dung lượng).
   Skin có sẵn chỉ đọc, muốn sửa phải clone. Chỉ Admin trở lên được đọc và sửa mã, clone, nhập/xuất.
   Client chỉ nhận danh sách skin được phép dùng, thumbnail và schema tham số. Skin dùng riêng cho một organization được.
6. Skin nền tảng **Minimal Clean**: control bar, điều hướng, danh sách scene, menu đa cấp, màn hình chờ, logo, watermark, info panel,
   gallery, chia sẻ, đổi ngôn ngữ, minimap/radar bật tắt được. Responsive desktop, tablet, mobile; dùng được bằng bàn phím.
7. `skins/README.md`: hướng dẫn tạo skin mới trong 10 bước.

## Nghiệm thu
- [ ] Clone rồi đổi màu, logo, vị trí control bar, không sửa dòng code nào ngoài thư mục skin
- [ ] Cùng một tour đổi skin mà dữ liệu tour không đổi
- [ ] Minimal Clean chạy với tour mẫu tĩnh ở 3 kích thước màn hình
- [ ] Test: Client gọi API đọc hay sửa mã skin đều nhận 403; tham số chứa mã bị từ chối
- [ ] `packages/skin-engine` không import từ `apps/` hay từ database
