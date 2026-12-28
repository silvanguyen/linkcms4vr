---
id: M11
title: Analytics
deps: [M09]
size: S
status: todo
updated:
---

# M11: Analytics

> Theo quy trình trong `CLAUDE.md`. Bắt đầu: `node scripts/module.mjs start 11`

## Mục tiêu
Thống kê gọn nhẹ, không phụ thuộc dịch vụ ngoài.

## Phạm vi file
`apps/api/src/analytics/`, script thu thập trong `apps/viewer`, trang thống kê trong `apps/admin`

## Công việc
1. Thu thập trong viewer: mở tour, xem scene, thời gian ở scene, bấm hotspot, gửi form. Gom lô, gửi bằng `sendBeacon`,
   không làm chậm tour, không ghi nhận trong preview.
2. Endpoint nhận sự kiện: validate, giới hạn tần suất, bỏ bot, chấp nhận tour nhúng ở domain khác.
3. Riêng tư: không lưu IP gốc hay dữ liệu cá nhân, mã phiên ngẫu nhiên, tôn trọng Do Not Track.
4. Tổng hợp theo ngày bằng job; xóa sự kiện thô sau thời hạn cấu hình được.
5. Dashboard theo project và khoảng ngày: lượt xem, phiên, thời gian trung bình, scene và hotspot hàng đầu, thiết bị, nguồn nhúng,
   tỉ lệ chuyển đổi sang lead. Có tổng quan ở trang chủ admin.

## Nghiệm thu
- [ ] Số liệu dashboard khớp với một kịch bản sự kiện biết trước
- [ ] API analytics chết thì tour vẫn chạy bình thường
- [ ] Dashboard phản hồi dưới 1 giây với 1 triệu sự kiện giả lập
