# CMS4VR và KRPano 1.25

Mã thử nghiệm: [`spikes/krpano/`](../spikes/krpano/README.md). Số đo lấy ngày 2026-12-28 trên Windows 11, 8 luồng CPU,
Chrome 159 headless, GPU Intel Iris Plus, `krpanotools` 1.25 (build 2026-12-18). Máy này **đã đăng ký license**
(viewer do `protect` sinh ra không có watermark, `viewer/krpano.js` gốc thì có).

## 1. makepano

```
krpanotools makepano -config=templates/vtour-multires.config <src> \
  -outputpath=<tmp> -tilepath=<tiles>/[c/]l%Al/%Av/l%Al[_c]_%Av_%Ah.%EXT% \
  -previewpath=<tiles>/preview.%EXT% -thumbpath=<tiles>/thumb.%EXT% -html=false -askforxmloverwrite=false
```

Ảnh **giả lập** 8192×4096 (PNG 26,7 MB): 4,3–5,1 giây/scene; tile 8,8 MB, 296 file.

```
<tiles>/preview.jpg  thumb.jpg  {f,b,l,r,u,d}/l{1,2,3}/<v>/l<level>_<side>_<v>_<h>.jpg
```

XML đầu ra (worker chỉ đọc phần `<image>` và lưu vào `media.meta`):

```xml
<image><cube url=".../%s/l%l/%v/l%l_%s_%v_%h.jpg" multires="512,640,1280,2624" /></image>
```

Chưa đo: ảnh 12000×6000, ảnh chụp thật (dung lượng sẽ khác ảnh giả lập), bản Linux.

## 2. Nạp viewer và JS API

- `embedpano({ target, xml, passQueryParameters: false, onready, onerror })`.
- XML từ chuỗi: `embedpano({ xml: null })` rồi `krpano.actions.loadxml(xmlString)`: chạy.
- Hotspot động: `addhotspot(name)`, `loadstyle(...)`, `krpano.set('hotspot[name].ath', v)`.
- Scene đầu tiên: điều kiện đúng là `xml.scene === null`. `scene` là mảng, `scene === null` không bao giờ đúng.

## 3. Kéo thả hotspot (cho M07)

Gán hàm JS cho `hotspot[name].ondown`, theo dõi `pointermove/up`, mỗi khung hình gọi `screentosphere(x, y)` rồi đặt
`ath/atv`. Giữ độ lệch con trỏ–tâm bằng `spheretoscreen`. Xem `spikes/krpano/web/editor.js`.

| Đo | Kết quả |
|---|---|
| Sai số vị trí sau khi thả | 0,5 px |
| Góc nhìn bị xê dịch khi kéo | 0 |
| FPS khi kéo, ~200 hotspot | 55–57 |
| Một lần `screentosphere` + `set` | ~0,005 ms |

Kết luận: đủ mượt cho Visual Editor. M07 đo lại với hotspot ảnh có hiệu ứng.

## 4. Skin

`tour.xml` chỉ chứa nội dung; `index.xml` include `tour.xml` rồi skin. Đổi skin = đổi dòng include, `tour.xml` giữ nguyên.

Đổi skin khi đang chạy:

```
removelayer(skin_root, true);
loadpano('index.xml?skin=gold', null, REMOVESCENES, BLEND(0.3), loadscene(<scene hiện tại>, view..., MERGE));
```

Phát hiện quan trọng: phần tử `keep="true"` **sống sót** qua `loadpano`, nên skin mới không thay được layer cũ cùng tên.
Quy ước bắt buộc cho skin (`validateSkin` trong `packages/skin-engine` kiểm lúc phát hành):

- Mọi layer nằm dưới `skin_root`; tên layer, style, action, events đều bắt đầu bằng `skin_`.
- Đổi skin phải gỡ `skin_root` và `skin_events` trước.
- Chữ trong layer không tự dịch lại khi đổi ngôn ngữ, trừ khi khai báo `link:language:translate(key)` hoặc skin tự vẽ lại.

## 5. `krpanotools protect`

**Bản `-demo` bỏ qua mọi giới hạn** (mọi domain đều chạy). Mọi kết quả dưới đây dùng bản không `-demo` trên máy đã có license.
Trên máy chưa đăng ký license thì chưa kiểm chứng được gì.

| Cờ (luôn kèm `-domain=allowed.test`) | allowed / sub / www | other.test | localhost, 127.0.0.1 | Ghi chú |
|---|---|---|---|---|
| (không thêm) | chạy | chặn `UNAUTHORIZED DOMAIN` | **chạy** | localhost được phép dù không khai báo |
| `-nolu -noex -noep` | chạy | chặn | chặn `LOCAL USAGE NOT ALLOWED` | |
| `-noee` | chạy | chặn | chạy | chặn cả iframe từ trang khác domain |
| `-nojs` | tải được, JS API mất | chặn | như trên | |
| `-pxml` | từ chối XML không mã hóa riêng | chặn | như trên | |

Iframe từ `other.test` nhúng viewer trên `allowed.test`: chạy (trừ `-noee`).

**Chọn cho publish:** `-domain=<host viewer> -nolu -noex` (đã thử đúng bộ này: `node spikes/krpano/check-protect.mjs`; chặn cả IP LAN 192.168.x, 10.x)

| Cờ | Dùng? | Lý do |
|---|---|---|
| `-domain` | có | bắt buộc theo Hosting License. Bao luôn mọi subdomain: không để khách kiểm soát subdomain |
| `-nolu` | có (production) | không có thì tải tour về chạy trên localhost được |
| `-noex` | có | XML và plugin chỉ từ cùng domain; tile và XML phải phục vụ cùng host với viewer |
| `-noee` | không | khách phải nhúng được bằng iframe |
| `-nojs` | không | skin, analytics và editor cần JS API |
| `-noep` | không | `passQueryParameters:false` đã đủ; chưa kiểm riêng tác dụng với `vars` |
| `-pxml` | không | preview nạp XML không mã hóa và XML từ chuỗi |
| `-bf` | không | cần Branding Free License |

Dev và CI: dùng `viewer/krpano.js` (có watermark demo) hoặc protect không `-nolu`. Viewer sinh ra chứa license của
công ty: sinh một lần khi triển khai, nằm ngoài git, không ghi log.

## 6. `krpanotools encrypt`

- `-p` (khóa công khai): mọi viewer krpano đọc được, gần như chỉ để che mắt.
- Mặc định (khóa riêng theo license): viewer đã protect đọc được (đã thử); XML lấy ra không dùng được với viewer license khác.

**Đề xuất:** khi publish tour `selfService`, mã hóa riêng `tour.xml`, `skin.xml`. Không chống được việc tải tile ảnh,
chỉ làm khó việc sao chép cấu trúc tour; chi phí gần như bằng 0. Tour nội bộ và preview không mã hóa. Cần người dùng xác nhận.

## 7. Quy tắc ánh xạ `TourDocument` → XML

Hiện thực: [`packages/krpano-engine`](../packages/krpano-engine/README.md). Ví dụ do engine sinh:
[tour-document.json](examples/tour-document.json) → [examples/tour/](examples/tour/).

| File | Nội dung |
|---|---|
| `index.xml` | include theo thứ tự: `tour.xml`, `skin/skin.xml`, `advanced.xml` (nếu có), `branding.xml`; action khởi động |
| `tour.xml` | `<languages>`, plugin, style, `<scene>` |
| `skin/…` | file skin đã ghép tham số: `<skin_settings>` trong `skin.xml`, `settings.css`, `settings.json` |
| `branding.xml` | logo nhà cung cấp, `zorder="9999"`, do engine sinh |
| `data.json` | menu, phòng, action của hotspot cho runtime |

| Dữ liệu | XML |
|---|---|
| `SceneDoc.id` | `<scene name="scene_<uuid bỏ gạch>">` |
| `name`, `tooltip`, `text` | `<languages name="vi" key="…">` và `link:language:translate(key)` |
| `view` | `<view hlookat vlookat fovtype="MFOV" fov fovmin fovmax limitview="auto">` |
| `image` | `<preview>` + `<image><cube url multires>` hoặc `<sphere url>` |
| hotspot `image` | `<hotspot style url ath atv scale alpha rotate distorted edge>` |
| hotspot `text` | `<hotspot type="text" text css bgcolor bgalpha padding>` |
| hotspot `polygon` | `<hotspot fillcolor fillalpha bordercolor borderalpha borderwidth><point ath atv/>…` |
| hotspot `video` | `<hotspot url="%VIEWER%/plugins/videoplayer.js" videourl posterurl>` |
| hotspot `audio` | plugin `soundinterface.js` + `cms_audiourl` + `onclick="cms_toggle_audio(loop, volume)"` |
| action `loadScene` | `loadscene(scene_…, null, MERGE, BLEND(0.5));` (kèm `lookat` nếu có view) |
| action khác | `js(cms4vr.hotspot(get(name)));`, thêm tham số `'over'` hoặc `'out'` cho `onOver`, `onOut`; payload nằm trong `data.json` |
| thuộc tính riêng của CMS | tiền tố `cms_` |

### Quy tắc an toàn (M03 bắt buộc có test)

1. Chuỗi người dùng **không bao giờ** đi vào thuộc tính action (`on*`). Action chỉ chứa ID do hệ thống sinh và số.
2. KRPano diễn giải giá trị bắt đầu bằng `calc:`, `get:`, `data:`, `link:`, **kể cả trong `<languages>`**, và BBCode `[b]`.
3. Vì vậy chữ người dùng đi qua `safeText()`: mọi ký tự đặc biệt thành entity số rồi mới escape XML (`<` → `&amp;#60;`,
   `:` → `&amp;#58;`). Chỉ escape HTML như bản nháp M00 là chưa đủ: tên `get:version` hiện ra số phiên bản.
4. URL asset do hệ thống tạo; không chứa `%`, `$` (trừ mẫu tile `%s %l %v %h` và `%VIEWER%` do engine viết).
5. Rich text chỉ đi qua `data.json`, đã làm sạch ở server.

Đã thử 21 chuỗi tấn công trên viewer 1.25 thật (`pnpm --filter @cms4vr/krpano-engine check:viewer`): chữ hiện đúng nguyên
văn, không chuỗi nào chạy được mã. Hệ quả: `scene.title`, `tooltip` đọc từ KRPano là HTML; code JS cần chữ thuần thì lấy từ `data.json`.
