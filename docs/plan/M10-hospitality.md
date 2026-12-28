---
id: M10
title: Khách sạn, Booking và đa ngôn ngữ
deps: [M06, M07, M08, M09]
size: L
status: todo
updated:
---

# M10: Khách sạn, Booking và đa ngôn ngữ

> Theo quy trình trong `CLAUDE.md`. Bắt đầu: `node scripts/module.mjs start 10`

## Mục tiêu
Các tính năng bán hàng cho khách sạn, resort và bất động sản.

## Phạm vi file
`apps/api/src/room/`, `apps/api/src/lead/`, trang tương ứng trong `apps/admin`, component runtime dùng chung cho cả ba skin

## Công việc
1. Phòng/căn hộ: giá, đơn vị tiền, diện tích, sức chứa, view, tiện nghi, gallery, scene liên kết. Có biến thể trường cho bất động sản
   (loại căn, hướng, trạng thái bán).
2. Tiện ích: nhà hàng, spa, hồ bơi… với gallery và giờ mở cửa.
3. Hotspot phòng và gallery hiển thị trong cả ba skin: lightbox, vuốt trên mobile.
4. Form liên hệ và booking: trường cấu hình được, ngày nhận/trả phòng, đồng ý xử lý dữ liệu cá nhân, chống spam, CORS cho tour đặt ở domain khác.
5. Lead: lưu database trước, rồi gửi email (SMTP) và webhook có ký, có thử lại. Trang quản lý lead: trạng thái, ghi chú, xuất CSV
   (chống chèn công thức). Có adapter để nối API booking sau này.
6. Đa ngôn ngữ: rà mọi nội dung hiển thị có đủ `vi` và `en`, báo phần thiếu bản dịch, đổi ngôn ngữ không tải lại tour,
   thêm ngôn ngữ thứ ba bằng cấu hình.

## Nghiệm thu
- [ ] Khách mở hotspot phòng, xem gallery, gửi booking; lead xuất hiện trong admin và email được gửi
- [ ] SMTP hỏng không làm mất lead
- [ ] Chạy hết tour bằng tiếng Anh không còn chữ tiếng Việt sót lại
- [ ] Client chỉ xem được lead của project mình
