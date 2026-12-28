# Tạo skin mới trong 10 bước

Skin là một thư mục `skins/<slug>/`. Không cần sửa dòng code nào ngoài thư mục đó. Chỉ cần đổi màu, logo hay vị trí cho một
dự án thì **không cần tạo skin**: đổi tham số của project là đủ.

1. **Chép** `skins/minimal-clean/` thành `skins/<slug>/` (chữ thường, số, gạch ngang). Trong CMS: nút Clone, hoặc nhập ZIP.
2. **Sửa `skin.json`**: `slug` trùng tên thư mục, `name`, `version`.
3. **Khai báo tham số** trong `params`: những gì khách được đổi bằng form. Kiểu: `color`, `boolean`, `number`, `enum`, `image`, `text`.
   Ảnh có `default` là `null` hoặc file trong `assets/`.
4. **Viết `skin.css`**. Tham số có sẵn dưới dạng biến: `control_position` → `--skin-control-position`. Tham số boolean, enum còn có
   dạng thuộc tính trên khung skin: `.cms-root[data-control-position='top']`.
5. **Viết `skin.js`**: gắn DOM vào `cms4vr.root`, lấy dữ liệu và ra lệnh qua `window.cms4vr` ([bảng bên dưới](#giao-diện-windowcms4vr)).
   Không gọi thẳng KRPano, không sửa DOM ngoài `cms4vr.root`.
6. **Viết `skin.xml`** nếu cần thứ gì trong canvas (radar, hiệu ứng). Tối thiểu phải có layer `skin_root`. Đọc tham số bằng
   `get:skin_settings.<key>`; màu ở đây có dạng `0xRRGGBB`.
7. **Vẽ lại khi có thay đổi**: nghe `sceneChange`, `localeChange`, `settingsChange`, `featuresChange`. Ẩn màn hình chờ khi có `ready`.
8. **Chừa chỗ cho logo nhà cung cấp**: `cms4vr.root` có `data-brand` (`lefttop`, `righttop`, `leftbottom`, `rightbottom`) và biến
   `--cms-brand-width`. Chỉ phủ toàn màn hình bằng màn hình chờ hoặc hộp thoại đóng được.
9. **Xem thử** bằng KRPano thật: thêm skin vào `packages/skin-engine/scripts/demo.mjs` rồi chạy
   `pnpm --filter @cms4vr/skin-engine build` và `pnpm --filter @cms4vr/skin-engine demo`. Thử ở 1440, 820, 390 px và chỉ dùng bàn phím.
10. **Chụp `thumbnail.jpg`** (640×400, dưới 300 KB) rồi khởi động lại API: skin tự vào CMS dưới dạng skin có sẵn, chỉ đọc.

## File trong gói

| File | Bắt buộc | Ghi chú |
|---|---|---|
| `skin.json`, `skin.xml`, `thumbnail.{jpg,png,webp}` | có | |
| `skin.css`, `skin.js` | không | khai báo trong `entry` |
| `assets/**` | không | xml, css, js, json, svg, md, txt, png, jpg, webp, gif, woff, woff2, mp3; tên không dấu, không khoảng trắng |

Giới hạn: 200 file, 2 MB mỗi file, 5 MB cả gói. `settings.css` và `settings.json` do hệ thống sinh cạnh các file này.

## Quy tắc của `skin.xml`

- Mọi `<layer>` nằm trong `skin_root`; layer, style, action, events, plugin, hotspot đều có `name` bắt đầu bằng `skin_`.
- Không khai báo `<skin_settings>`, `<contextmenu>`, `<scene>`; không nhắc tới `cms_brand`; `zorder` dưới 9999.
- Plugin nào đang bật: `cms_features.gyro`, `.webvr`, `.radar`, `.map`. Radar dùng style `cms_radar`.

## Giao diện `window.cms4vr`

Kiểu đầy đủ: `SkinRuntime` trong `packages/contracts/src/skin.ts`.

| Lệnh | Tác dụng |
|---|---|
| `root` | phần tử để gắn DOM; con trực tiếp tự nhận chuột, chỗ trống vẫn kéo được pano |
| `getProject()`, `getScenes()`, `getScene()`, `getMenu()` | dữ liệu tour; tên scene đã theo ngôn ngữ đang chọn |
| `getLocales()`, `getLocale()`, `setLocale(code)`, `text(chuỗi)` | ngôn ngữ; `text` dùng cho nhãn menu |
| `getSettings()` | giá trị tham số; ảnh là URL hoặc `null` |
| `getFeatures()` | gyro, VR, radar, bản đồ, toàn màn hình có dùng được trên máy này không |
| `loadScene(id, view?)`, `zoom(±1)`, `toggleFullscreen()`, `toggleGyro()`, `enterVr()` | điều khiển |
| `setMap({ align, x, y, width, height })`, `setMap(null)` | hiện bản đồ ở vị trí cho trước, ẩn |
| `run(action)` | chạy action của menu: mở popup, gallery, thông tin, phòng, form, URL, media |
| `getShareUrl()` | link để chia sẻ |
| `callSkinAction('skin_…')` | gọi action trong `skin.xml` |
| `on(sự kiện, hàm)` | `ready`, `sceneChange`, `localeChange`, `settingsChange`, `featuresChange`; trả về hàm hủy |

Hộp thoại, tooltip và chuyển động của hotspot do runtime lo. Đổi giao diện của chúng bằng biến trên `.cms-tour`: `--cms-surface`,
`--cms-text`, `--cms-accent`, `--cms-on-accent`, `--cms-radius`, `--cms-font`, hoặc bằng class `.cms-dialog`, `.cms-tooltip`, `.cms-gallery`.
