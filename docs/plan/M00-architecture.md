---
id: M00
title: Kiến trúc và hợp đồng
deps: []
size: M
status: review
updated: 2026-12-28
---

# M00: Kiến trúc và hợp đồng

> Theo quy trình trong `CLAUDE.md`. Bắt đầu: `node scripts/module.mjs start 00`

## Mục tiêu
Chốt kiến trúc, database schema và hợp đồng dữ liệu để các module sau chạy song song được. Module này chỉ viết tài liệu
và một bản thử nghiệm nhỏ, chưa viết code sản phẩm.

## Phạm vi file
`docs/`, `spikes/krpano/`

## Công việc
1. Đọc `docs/CMS4VR_Prompt_KRPano.md` và các quyết định tạm trong `docs/plan/README.md`. Phản biện chỗ nào chưa hợp lý.
2. **Thử nghiệm KRPano** với bản tải về ở `vendor/krpano/` (nếu chưa có, dừng lại và nhờ người dùng tải):
   - `krpanotools makepano` với một ảnh equirectangular: ghi lại lệnh, cấu trúc output, thời gian, dung lượng.
   - Trang tối thiểu: `embedpano`, nạp XML từ chuỗi, thêm hotspot động, đổi `ath/atv` qua JS API.
   - Kéo hotspot bằng chuột với `screentosphere`: xác nhận đủ mượt cho Visual Editor ở M07.
   - Một skin nạp bằng `<include>`, có `<skin_settings>`, đổi skin mà không sửa tour.xml.
   - `krpanotools protect` với `-domain`: viewer chạy trên domain cho phép và bị chặn ở domain khác; xác nhận JS API, iframe nhúng ở
     trang ngoài, và preview trên localhost vẫn chạy. Chọn thêm các cờ khác và ghi lý do. Bản demo không thử được thì ghi là chưa kiểm chứng.
   - `krpanotools encrypt` cho XML publish: có nên dùng để khách khó sao chép tour hay không.
3. Viết `docs/ARCHITECTURE.md`: sơ đồ thành phần, luồng dữ liệu (soạn → preview → publish), cây thư mục,
   origin của admin/api/viewer, hàng đợi xử lý ảnh, phân quyền theo từng role, chiến lược preview và publish.
4. Viết `docs/DATABASE.md`: **toàn bộ** bảng cho cả dự án, gồm organization (kèm hạn mức dung lượng và số tour), user/role, category, menu + menu item lồng nhau, project,
   scene, hotspot, media, skin + phiên bản skin, project version, room, lead, sự kiện analytics. Nêu khóa ngoại, index, ràng buộc.
   Bảng nghiệp vụ có `organizationId`; project có `selfService`.
5. Viết `docs/CONTRACTS.md`: kiểu TypeScript của
   - `TourDocument` (project, scenes, hotspots, menu, skin, i18n), nguồn duy nhất để sinh XML
   - `LocalizedString`, `Hotspot` (union theo loại), `HotspotAction`, `SkinManifest` (kèm schema tham số)
   - quy ước REST: đường dẫn, lỗi, phân trang, danh sách endpoint theo module
   - **ma trận quyền** từng role x từng thao tác, theo mục "Khách hàng tự tạo tour" trong `CLAUDE.md`
6. Viết `docs/KRPANO.md`: kết quả thử nghiệm và quy tắc ánh xạ `TourDocument` → XML, có ví dụ XML đầu ra.
7. Rà lại prompt M01-M12, sửa những chỗ mâu thuẫn với kiến trúc đã chốt (không sửa frontmatter).

## Nghiệm thu
- [ ] Mọi yêu cầu trong tài liệu gốc đều được gán cho một module (có bảng đối chiếu)
- [ ] Bản thử nghiệm chạy được: 2 scene, hotspot kéo thả, đổi skin
- [ ] Có ví dụ `TourDocument` hoàn chỉnh kèm XML tương ứng
- [ ] Nêu rõ các quyết định cần người dùng xác nhận, nhất là câu hỏi về license cần gửi krpano GmbH
