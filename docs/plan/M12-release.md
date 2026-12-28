---
id: M12
title: Hoàn thiện, triển khai và tài liệu
deps: [M10, M11]
size: L
status: todo
updated:
---

# M12: Hoàn thiện, triển khai và tài liệu

> Theo quy trình trong `CLAUDE.md`. Bắt đầu: `node scripts/module.mjs start 12`

## Mục tiêu
Đưa sản phẩm tới mức sẵn sàng vận hành thật.

## Phạm vi file
Toàn bộ repo

## Công việc
1. E2E Playwright cho luồng chính: đăng nhập → project → panorama → hotspot → skin → publish → khách xem → booking → thống kê.
2. Đọc mục "việc còn nợ" trong mọi `docs/handoff/`: xử lý hết hoặc ghi thành danh sách có lý do.
3. Đối chiếu từng yêu cầu trong `docs/CMS4VR_Prompt_KRPano.md`: lập bảng đạt / chưa đạt / thay đổi.
4. Bảo mật: chạy `/security-review`, rà phân quyền mọi endpoint, CSP và CORS, dependency; quét lịch sử git tìm license và secret.
   Rà riêng ranh giới Client: thử truy cập chéo organization ở mọi endpoint, tìm license trong response, log và file publish,
   đối chiếu từng điều khoản Hosting License.
5. Hiệu năng: tour 100 scene x 30 hotspot, truy vấn N+1, thời gian tới khung hình đầu tiên trên mobile 4G.
6. Triển khai: Docker image cho api (kèm chỗ gắn `krpanotools` bản Linux), admin và viewer; compose production với HTTPS;
   health check, backup và **thử khôi phục** database cùng media.
7. Tài liệu trong `docs/guide/`: hướng dẫn riêng cho Admin, Editor và Client (có ảnh chụp), hướng dẫn tạo skin, triển khai, xử lý sự cố, README gốc.

## Nghiệm thu
- [ ] Dựng được production từ máy trống chỉ bằng tài liệu
- [ ] E2E xanh trong CI, không còn lỗi bảo mật mức cao
- [ ] Bảng đối chiếu yêu cầu không còn mục nào chưa giải thích
- [ ] Đã khôi phục thành công từ một bản backup

Không tự triển khai lên server thật khi người dùng chưa yêu cầu.
