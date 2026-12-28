---
id: M06
title: Danh mục và Menu
deps: [M05]
size: S
status: todo
updated:
---

# M06: Danh mục và Menu

> Theo quy trình trong `CLAUDE.md`. Bắt đầu: `node scripts/module.mjs start 06`

## Mục tiêu
Danh mục và hệ thống menu đa cấp điều khiển tour.

## Phạm vi file
`apps/api/src/menu/`, `apps/api/src/category/`, trang tương ứng trong `apps/admin`

## Công việc
1. Danh mục: CRUD, lồng nhau, slug, thứ tự; gán cho project và scene; lọc theo danh mục.
   Danh mục và menu global do công ty quản lý, Client chỉ dùng và ghi đè trong project của mình.
2. Menu: global hoặc theo project; project dùng menu global thì có thể ghi đè. Cây kéo thả nhiều cấp, nhãn đa ngôn ngữ, icon, ẩn/hiện.
3. Mục menu dùng chung bộ `HotspotAction` trong contracts: chuyển scene, mở popup, gallery, form, URL; hoặc chỉ là nhóm.
4. Đưa menu vào `TourDocument` để skin hiển thị. Tự tạo menu từ danh sách scene theo danh mục.
5. Xóa scene đang được menu dùng: cảnh báo và đánh dấu mục hỏng.

## Nghiệm thu
- [ ] Menu 3 cấp hiển thị và chuyển scene đúng trong preview, cả trên mobile
- [ ] Không tạo được vòng lặp cha con
- [ ] Đổi menu global cập nhật các project không ghi đè
