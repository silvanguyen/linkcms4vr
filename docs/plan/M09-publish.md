---
id: M09
title: Viewer và Xuất bản
deps: [M05]
size: L
status: todo
updated:
---

# M09: Viewer và Xuất bản

> Theo quy trình trong `CLAUDE.md`. Bắt đầu: `node scripts/module.mjs start 09`

## Mục tiêu
Xuất tour thành bản tĩnh, có phiên bản, chia sẻ được bằng link và iframe.

## Phạm vi file
`apps/api/src/publish/`, `apps/viewer/` (trừ route preview và runtime editor), trang xuất bản trong `apps/admin`

## Công việc
1. Publish chạy trong hàng đợi: kiểm tra tour (scene thiếu ảnh, link hỏng, XML lỗi) → chụp `TourDocument` → sinh file →
   ghi vào thư mục phiên bản bất biến → chuyển con trỏ "đang chạy". Lỗi giữa chừng không ảnh hưởng bản đang chạy.
2. Versioning: danh sách, ghi chú, xem lại, quay về phiên bản cũ, tạo lại bản nháp từ phiên bản cũ, dọn bản cũ.
3. Đích: local và S3/CDN với header cache đúng (asset lâu dài, HTML ngắn). Xuất ZIP tự chạy trên hosting tĩnh, có chỉ dẫn về license.
4. Viewer công khai `/t/:slug`: tải nhanh, thông báo khi thiết bị không hỗ trợ WebGL, deep link tới scene.
5. SEO: title, description, og:image theo ngôn ngữ, sitemap, tùy chọn noindex.
6. Mã nhúng iframe responsive có gyro/fullscreen/VR, giới hạn domain được nhúng, QR code.
7. Mật khẩu tour: kiểm tra ở server, cookie ký, giới hạn số lần thử, bảo vệ cả XML và tile. Tour có mật khẩu không đưa lên CDN công khai
   hay ZIP; giao diện phải nói rõ điều này.

## Nghiệm thu
- [ ] Publish, sửa nháp (bản đang chạy không đổi), publish lại, quay về bản trước
- [ ] ZIP chạy được trên một web server tĩnh
- [ ] Tour có mật khẩu: gọi thẳng URL tile hay XML đều bị chặn
- [ ] Nhúng iframe chạy trên iOS Safari và Android Chrome (ghi rõ nếu chưa có máy thật để thử)
