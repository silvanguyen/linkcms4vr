---
id: M02
title: Media Library và xử lý panorama
deps: [M01]
size: L
status: todo
updated:
---

# M02: Media Library và xử lý panorama

> Theo quy trình trong `CLAUDE.md`. Bắt đầu: `node scripts/module.mjs start 02`

## Mục tiêu
Kho media tập trung và quy trình biến ảnh equirectangular thành tile đa độ phân giải.

## Phạm vi file
`apps/api/src/media/`, trang media trong `apps/admin`, component `MediaPicker`

## Công việc
1. Storage adapter chung cho local và S3-compatible (thử với MinIO), chọn bằng biến môi trường. Thiết kế để thêm Cloudinary sau.
2. Upload: ảnh lớn (panorama hàng trăm MB) theo từng phần, có tiến độ và thử lại; kiểm tra MIME theo nội dung file, giới hạn
   kích thước, tên file an toàn. Loại media: panorama, image, icon, video, audio. SVG phải được làm sạch.
3. Hàng đợi (pg-boss, không cần Redis): panorama → `krpanotools makepano` → tile, preview, thumbnail; đọc cấu hình ảnh từ
   XML đầu ra (`<image>`, xem `docs/KRPANO.md` mục 1) và lưu vào media. Trạng thái và lỗi hiển thị trong admin, cho chạy lại. Giới hạn số job đồng thời.
   Áp dụng hạn mức dung lượng theo organization và chia lượt công bằng để một khách không chiếm hết hàng đợi.
4. Gọi tools bằng mảng tham số, không qua shell. License lấy từ biến môi trường và không ghi vào log. Thiếu tools thì báo lỗi rõ ràng.
5. Khi không có `krpanotools`: dùng ảnh sphere đơn thu nhỏ bằng sharp, để dev và CI vẫn chạy được.
6. Trang Media: lưới, lọc, tìm kiếm, thư mục/tag, xem trước, kéo thả nhiều file, sửa tên và alt. Chặn xóa media đang được dùng.
7. `MediaPicker` dùng lại được: `<MediaPicker type value onChange multiple />`.

## Nghiệm thu
- [ ] Upload panorama 12000x6000 và nhận được tile + thumbnail; upload bị ngắt thì tiếp tục được
- [ ] Đổi từ local sang S3 chỉ bằng `.env`
- [ ] Job lỗi không làm hỏng hàng đợi, có nút chạy lại
- [ ] Test: media tách biệt theo organization; hết hạn mức thì từ chối và báo rõ; lỗi job trả cho Client không lộ license hay đường dẫn server
- [ ] Test: file giả đuôi bị từ chối, không xóa được media đang dùng
