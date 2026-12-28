# Kế hoạch CMS4VR

13 module, mỗi module là một prompt độc lập chạy trong một phiên chat. Tiến độ: [PROGRESS.md](../../PROGRESS.md).

## Cách chạy

Mở phiên chat mới tại thư mục gốc của dự án rồi gửi:

```
Thực hiện module docs/plan/M00-architecture.md
```

Phiên chat tự tạo nhánh, làm, tự kiểm tra rồi dừng chờ duyệt. Bạn xem thử và trả lời một trong hai:

- `Duyệt` → phiên chat merge vào `main`, push GitHub và cập nhật tiến độ
- Nêu chỗ cần sửa → phiên chat sửa rồi trình lại

Phiên chat bị ngắt giữa chừng: mở phiên mới và gửi lại đúng prompt đó, nó sẽ làm tiếp trên nhánh cũ.

## Thứ tự

| Đợt | Module | Cách chạy |
|---|---|---|
| 1 | M00 Kiến trúc | Một mình |
| 2 | M01 Nền tảng | Một mình |
| 3 | M02 Media · M03 KRPano Engine · M04 Skin Engine | Song song 3 phiên |
| 4 | M05 Project + Preview | Một mình |
| 5 | M06 Menu · M07 Hotspot Editor · M08 Skin Studio · M09 Publish | Song song 4 phiên |
| 6 | M10 Khách sạn (chờ cả đợt 5) · M11 Analytics (chỉ chờ M09) | Song song 2 phiên |
| 7 | M12 Hoàn thiện | Một mình |

Chạy tuần tự M00 → M12 cũng đúng. Khi chạy song song, duyệt và merge **từng module một**. Nếu máy yếu, chạy 2 phiên một lúc.

## Quản lý tiến độ

```
node scripts/module.mjs status      # bảng tiến độ và module chạy được ngay
node scripts/module.mjs start 02    # tạo nhánh + worktree, chặn nếu module phụ thuộc chưa xong
node scripts/module.mjs review 02   # push nhánh, chuyển sang chờ duyệt
node scripts/module.mjs finish 02   # kiểm tra lại, merge vào main, push, dọn nhánh
```

Ba lệnh sau do phiên chat tự chạy. Trạng thái chỉ nằm ở một nơi là frontmatter của file module, `PROGRESS.md` được sinh ra từ đó.
Mỗi module làm trong `.worktrees/mxx`, có cổng và database riêng nên các phiên không giẫm lên nhau.

## Quyết định (NestJS + Next.js đã chốt, phần còn lại M00 xác nhận)

| Hạng mục | Chọn | Lý do |
|---|---|---|
| Backend | NestJS | Dùng chung kiểu dữ liệu và bộ sinh XML với admin và viewer, không phải viết hai lần |
| Admin | Next.js, Tailwind, shadcn/ui | Theo đề xuất gốc |
| Database | PostgreSQL + Prisma | Toàn bộ schema tạo ở M01 để tránh đụng migration |
| Hàng đợi | pg-boss | Chạy trên PostgreSQL, bớt được Redis |
| Lưu trữ | Local + S3 (MinIO khi dev) | Cloudinary thêm sau qua adapter |
| Preview | iframe ở origin riêng | Mã JS của skin không chạm được phiên đăng nhập admin |

## Lưu ý về KRPano

- **Hosting License là bắt buộc trước khi mở cho khách dùng.** Khách tự tạo tour nên cần [krpano Hosting License](https://krpano.com/buy/hostinglicense/)
  (999 €/năm chưa VAT, giá xem ngày 2026-12-28), mua thêm bên cạnh license thường. Điều kiện chính: khách được nhúng bằng iframe nhưng không được
  tải về tự host; luôn có logo nhà cung cấp không gỡ được; viewer phải khóa domain. Phát triển nội bộ bằng bản demo thì chưa cần mua.
- **License của công ty** chỉ nằm trên server. Quyền của khách được chốt trong `CLAUDE.md`, mục "Khách hàng tự tạo tour".
- **Repo đang public.** Viewer, tools và license nằm trong `vendor/krpano/`, đã được gitignore.
- **`<skin>`.** Tài liệu gốc nhắc tới phần tử này nhưng XML reference 1.25 không có. Skin được làm bằng `<include>` và `<layer>`.
- **Server.** Cắt tile cần chạy `krpanotools`, nên production cần VPS hoặc container, shared hosting thường không đủ.

## Chuẩn bị trước M00

1. Tải KRPano 1.25 tại https://krpano.com/download/ và giải nén vào `vendor/krpano/`. Bản demo dùng được để phát triển, có watermark.
2. Mở Docker Desktop (cần từ M01, cho PostgreSQL và MinIO).
3. Để sẵn 2-3 ảnh panorama equirectangular để thử.
