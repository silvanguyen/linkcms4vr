---
id: M07
title: Hotspot Visual Editor
deps: [M05]
size: L
status: todo
updated:
---

# M07: Hotspot Visual Editor

> Theo quy trình trong `CLAUDE.md`. Bắt đầu: `node scripts/module.mjs start 07`

## Mục tiêu
Trình soạn hotspot trực quan trên ảnh 360°, ưu tiên hàng đầu là **độ mượt**.

## Phạm vi file
`packages/hotspot-engine/`, `apps/api/src/hotspot/`, trang editor trong `apps/admin`, phần runtime editor trong `apps/viewer`

## Công việc
1. Bố cục: danh sách scene bên trái, viewer ở giữa, bảng thuộc tính bên phải, thanh công cụ thêm hotspot.
2. Thao tác trên ảnh: bấm để đặt, kéo để di chuyển, kéo góc để đổi kích thước, chọn nhiều, bắt dính, sao chép và dán giữa các scene.
   Khi kéo, cập nhật thẳng qua JS API trong iframe; chỉ gửi kết quả về admin khi thả chuột.
3. Polygon: bấm từng điểm, kéo điểm, thêm/xóa điểm, màu viền và nền.
4. Loại hotspot: chuyển scene (chọn đích, góc nhìn đến, hiệu ứng), info, popup, gallery, URL, video, audio, text, image, polygon.
   Loại form/booking và phòng: lưu được cấu hình, giao diện khi xem do M10 làm.
5. Tùy biến: `ath/atv`, scale, alpha, rotation, distorted, edge, tooltip, icon riêng, animation (pulse, bounce, rotate), hiệu ứng khi rê chuột.
   Style dùng lại cho nhiều hotspot; thư viện preset cho khách sạn.
6. Undo/redo, tự lưu có trạng thái, phím tắt, cảnh báo khi hai người cùng sửa (kiểm tra phiên bản).
7. XML nâng cao cho từng hotspot với `validateXml`, chỉ Admin trở lên. Client dùng đủ các công cụ trực quan còn lại;
   nội dung rich text được làm sạch ở server.

## Nghiệm thu
- [ ] Kéo hotspot giữ khoảng 60 fps trên scene 50 hotspot (đo và ghi số liệu vào handoff)
- [ ] Vị trí sau khi lưu và tải lại trùng với lúc thả chuột ở mọi góc nhìn và mức zoom
- [ ] Undo/redo đúng cho thêm, xóa, di chuyển và sửa thuộc tính
- [ ] Mọi loại hotspot soạn được mà không cần viết XML, kiểm bằng tài khoản Client
