# @cms4vr/skin-engine

Gói skin, tham số và runtime trong trình duyệt. Không phụ thuộc database hay `apps/`. Cách viết skin: [skins/README.md](../../skins/README.md).

```ts
import { resolveSkin, runtimeFiles, validateSkin } from '@cms4vr/skin-engine'

const { files, settings, css } = resolveSkin(skinFiles, project.skinParams, {
  resolveImage: (mediaId) => urls.get(mediaId), // phải kiểm media thuộc đúng tổ chức
})
// files: skin/skin.xml (đã có <skin_settings>), skin/skin.css, skin/skin.js, skin/assets/…, skin/settings.css, skin/settings.json
```

| Hàm | Dùng khi |
|---|---|
| `checkParams(manifest, values)` | trước khi lưu tham số vào project; trả danh sách lỗi |
| `keepValidParams(manifest, values)` | project đổi skin hoặc lên phiên bản mới |
| `validateSkin(files)` | trước khi phát hành; ném `SkinError` kèm mọi lỗi |
| `readSkinZip`, `writeSkinZip`, `readSkinDir`, `starterSkin`, `withIdentity` | nhập, xuất, nạp từ đĩa, tạo mới, clone |

## Trang tour

`buildTour` + `resolveSkin` + `runtimeFiles()` (`runtime/cms4vr.js`, `runtime/cms4vr.css`) là đủ file. Trang mẫu: `PAGE` trong
[scripts/demo-server.mjs](scripts/demo-server.mjs).

```js
const controller = cms4vrStart({ container, embed: embedpano, data, settings, skinScript: 'skin/skin.js', shareUrl, openForm })
controller.updateSettings(settings, css) // đổi tham số ngay, không nạp lại trang
controller.refreshHotspots()             // sau khi thêm, sửa hotspot lúc đang chạy
```

Thứ tự CSS: `runtime/cms4vr.css`, `skin/settings.css`, `skin/skin.css`.

## Kiểm tra

```
pnpm test                                            # chạy trong CI
pnpm build && pnpm check:viewer [thư mục ảnh] [mục]  # KRPano và Chrome thật
pnpm build && pnpm demo [cổng]                       # tự xem bằng trình duyệt
```
