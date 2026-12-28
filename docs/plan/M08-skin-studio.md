---
id: M08
title: Skin Studio và skin mẫu
deps: [M05]
size: L
status: todo
updated:
---

# M08: Skin Studio và skin mẫu

> Theo quy trình trong `CLAUDE.md`. Bắt đầu: `node scripts/module.mjs start 08`

## Mục tiêu
Giao diện quản lý, tùy biến skin với preview tức thời, và hai skin cao cấp.

## Phạm vi file
Trang skin trong `apps/admin`, `skins/modern-hotel/`, `skins/luxury-resort/`. Sửa `packages/skin-engine` khi thật cần.

## Công việc
1. Thư viện skin: thumbnail, xem thử với project bất kỳ, clone, nhập/xuất ZIP, xem project nào đang dùng.
2. **Chế độ tùy biến** cho mọi dự án: form sinh tự động từ schema tham số trong manifest (màu, font, logo, icon, bật/tắt thành phần),
   preview đổi ngay khi chỉnh, lưu vào project mà không cần clone.
   Đây là phần duy nhất của Skin Studio mà Client thấy.
3. **Chế độ mã nguồn** (Admin trở lên, chỉ với skin đã clone): cây file, Monaco cho XML/CSS/JS/JSON, lưu bản nháp, lịch sử phiên bản,
   so sánh và khôi phục. Mã chỉ chạy trong iframe preview ở origin viewer.
4. Preview chuyển được desktop, tablet, mobile.
5. **Modern Hotel**: hiện đại, thanh điều hướng dưới, thẻ phòng, nút đặt phòng nổi bật.
6. **Luxury Resort**: sang trọng, font serif, menu toàn màn hình, chuyển cảnh chậm, màn hình chào.
   Ba skin phải khác nhau về bố cục, không chỉ khác màu.
7. Trước khi dừng để duyệt: chụp màn hình hai skin ở 3 kích thước và đưa cho người dùng xem.

## Nghiệm thu
- [ ] Cá nhân hóa skin cho dự án mới (logo, màu, font) chỉ bằng form, không viết code, bằng tài khoản Client
- [ ] Clone, sửa CSS, xem kết quả, khôi phục bản cũ
- [ ] Hai skin mới dùng đúng giao diện runtime của M04, đủ thành phần trong yêu cầu gốc
- [ ] Skin lỗi JS không làm hỏng trang admin
