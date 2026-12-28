---
id: M05
title: Project, Panorama và Preview
deps: [M02, M03, M04]
size: L
status: todo
updated:
---

# M05: Project, Panorama và Preview

> Theo quy trình trong `CLAUDE.md`. Bắt đầu: `node scripts/module.mjs start 05`

## Mục tiêu
Quản lý project và scene, xem trước tour bằng KRPano thật ngay trong admin.

## Phạm vi file
`apps/api/src/project/`, trang project trong `apps/admin`, route preview trong `apps/viewer`, component `KrpanoPreview`

## Công việc
1. Project: tạo, sửa, nhân bản, lưu trữ, gán người dùng, chọn skin và tham số skin, ngôn ngữ, scene bắt đầu.
   Client tự tạo tour trong organization của mình theo hạn mức; có trình tạo tour từng bước cho người không rành kỹ thuật.
   Bật `selfService` khi Client tạo hoặc được cấp quyền sửa, và báo cho Admin biết hệ quả trước khi cấp quyền.
2. Scene: thêm hàng loạt từ Media, kéo thả thứ tự, tên đa ngôn ngữ, thumbnail, bật/tắt.
3. `TourDocumentService.load(projectId)`: đọc database thành `TourDocument`. Đây là đường duy nhất để sinh XML, dùng cho cả preview và publish.
4. `apps/viewer` route `/preview/:projectId`: token ngắn hạn, nạp skin và XML sinh tức thời, chạy trong iframe ở origin riêng.
5. `KrpanoPreview` cho admin: giao tiếp qua `postMessage` có kiểu và kiểm tra origin; có sẵn lệnh và sự kiện để M07 mở rộng:
   đổi scene, lấy/đặt view, cập nhật hotspot, tọa độ con trỏ.
6. Nút "Lấy góc nhìn hiện tại" lưu `hlookat`, `vlookat`, `fov`. Đổi dữ liệu là preview cập nhật, không tải lại trang.
7. Tab "XML nâng cao" (Admin trở lên): Monaco, xem XML đã sinh, sửa phần chèn thêm ở cấp project và scene, báo lỗi theo dòng từ `validateXml`.
   Bật/tắt plugin KRPano. Với Client: API không trả các trường này và từ chối khi gửi lên.

## Nghiệm thu
- [ ] Từ con số 0: tạo project, thêm 5 panorama, đặt góc nhìn, xem tour chạy trong admin
- [ ] Đổi thứ tự, tên hay góc nhìn hiện trên preview trong dưới 1 giây
- [ ] XML sai không lưu được và chỉ đúng dòng lỗi
- [ ] Preview không mở được khi thiếu token hoặc token hết hạn; Editor không vào được project không được gán
- [ ] Một tài khoản Client tự tạo tour hoàn chỉnh mà không thấy XML, mã hay cấu hình KRPano ở đâu trong giao diện và API admin
