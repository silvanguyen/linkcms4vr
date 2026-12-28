# CMS4VR: quy tắc chung cho mọi phiên chat

CMS tạo, quản lý và xuất bản Virtual Tour 360° trên KRPano cho khách sạn, resort và bất động sản.
Trả lời và viết tài liệu bằng tiếng Việt. Code, tên biến và tên API bằng tiếng Anh.

- Yêu cầu gốc: `docs/CMS4VR_Prompt_KRPano.md`
- Kế hoạch: `docs/plan/README.md`; prompt từng module: `docs/plan/Mxx-*.md`
- Kiến trúc và hợp đồng dữ liệu (có sau M00): `docs/ARCHITECTURE.md`

## Quy trình khi được yêu cầu chạy module Mxx

1. Từ thư mục gốc: `node scripts/module.mjs start xx`. Script tạo nhánh `mxx` và worktree `.worktrees/mxx`.
   Nếu nó báo worktree đã có thì đó là phiên làm dở: đọc `git log` ở đó và làm tiếp.
2. **Chỉ sửa file trong `.worktrees/mxx/`.** Thư mục gốc luôn ở `main`, phiên khác cũng đang dùng nó.
3. Đọc prompt của module, `docs/ARCHITECTURE.md` và `docs/handoff/` của các module phụ thuộc.
4. Làm, commit nhỏ theo Conventional Commits, push nhánh thường xuyên.
5. Chạy `pnpm check` và tự kiểm từng mục nghiệm thu bằng app chạy thật.
6. Viết `docs/handoff/Mxx.md`, tối đa một trang: đã làm gì, API/hàm module sau cần dùng, khác biệt so với
   kế hoạch, việc còn nợ.
7. `node scripts/module.mjs review xx`, rồi **DỪNG**. Báo cách xem thử, kết quả từng mục nghiệm thu, điều chưa đạt.
8. Chỉ khi người dùng nói đã duyệt: `node scripts/module.mjs finish xx`. Nếu được yêu cầu sửa: sửa,
   commit, chạy lại bước 7.

## Để chạy song song không đụng nhau

- Chỉ sửa thư mục thuộc module (mục "Phạm vi file" trong prompt). Cần sửa chỗ khác thì sửa tối thiểu và ghi vào handoff.
- Không sửa tay `PROGRESS.md` hay frontmatter trong `docs/plan/`: script lo việc này.
- `packages/contracts` và schema Prisma là hợp đồng chung: được thêm trường tùy chọn, không đổi tên hay xóa.
  Thay đổi phá vỡ thì dừng lại hỏi người dùng.
- Xung đột `pnpm-lock.yaml`: lấy bản của main rồi chạy `pnpm install`, không gộp tay.
- Mỗi worktree có cổng và database riêng trong `.env` do script tạo. Không ghi cứng cổng.

## KRPano

- Phiên bản đích: 1.25. Tra https://krpano.com/docu/xml/, /docu/actions/, /docu/js/, /docu/tools/ trước khi dùng
  một thuộc tính hay action chưa chắc. Không đoán cú pháp.
- **Repo public: không bao giờ commit viewer, tools, license key hay file nào trong `vendor/krpano/`.**
- XML reference 1.25 không có phần tử `<skin>`. Skin là file XML được `<include>`, gồm `<layer>`, `<style>`,
  `<action>`, `<events>` và phần tử tham số tự đặt như `<skin_settings>`.
- Mọi XML sinh qua `packages/krpano-engine`. Không nối chuỗi XML ở nơi khác; luôn escape dữ liệu người dùng.
- Nhúng viewer với `passQueryParameters:false`. Không che hay gỡ mục krpano trong context menu.

## Chất lượng

- TypeScript strict; validate mọi đầu vào API bằng schema trong `packages/contracts`.
- Test cho logic và phân quyền. Không bỏ qua hay nới lỏng test để cho qua.
- XML/JS/HTML do người dùng nhập chỉ dành cho Admin trở lên và chỉ chạy trên origin của viewer, không trên origin admin.
- Nội dung hiển thị cho khách xem tour là chuỗi đa ngôn ngữ (`vi`, `en`).
