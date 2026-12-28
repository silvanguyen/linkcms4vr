# @cms4vr/krpano-engine

`TourDocument` → bộ file XML KRPano 1.25. TypeScript thuần, không phụ thuộc database, NestJS hay trình duyệt. Là nơi duy nhất sinh XML.

## Sinh tour

```ts
import { buildTour } from '@cms4vr/krpano-engine'

const { files, issues } = buildTour(document, { mode: 'publish' })
for (const { path, content } of files) await storage.write(`${versionDir}/${path}`, content)
if (issues.some((i) => i.severity === 'error')) throw new Error('Chưa đủ điều kiện publish')

// Preview: cùng nội dung, chỉ thêm tiền tố cho asset
buildTour(document, { mode: 'preview', assetBase: '/preview-assets/' })
```

`files`: `index.xml`, `tour.xml`, `advanced.xml` (khi có XML nâng cao cấp project), `branding.xml`, `data.json`.
Engine không sinh file skin: chép skin vào `skin/skin.xml`, hoặc đổi bằng `skinUrl`.

| Trường hợp | Kết quả |
|---|---|
| Dữ liệu sai schema, URL hay đường dẫn không an toàn, trùng id | ném `TourBuildError` |
| Scene đích đã tắt, kiểu hotspot đã xóa | bỏ liên kết, `issues` mức `warning` |
| XML nâng cao có lỗi | bỏ cả đoạn, `issues` mức `error` kèm `line`, `sceneId` |

Tùy chọn khác: `defaultIconUrl` (mặc định `assets/hotspot.png`), `branding: false` (chỉ có tác dụng với tour nội bộ).

## Kiểm tra XML

```ts
import { hasErrors, validateXml } from '@cms4vr/krpano-engine'

const issues = validateXml(xml, { context: 'scene', scenes: [sceneName(id)] })
// [{ severity: 'error', code: 'OVERRIDES_GENERATED', message: '...', line: 3, column: 5 }]
```

`context`: `document` (file engine sinh), `skin` (file skin, gốc `<krpano>`), `project` và `scene` (đoạn XML nâng cao, không có `<krpano>`).
Thuộc tính nâng cao của một hotspot: `advancedAttributeProblem(name, value)`.

## Test

```
pnpm test                          # vitest; đổi output có chủ ý thì thêm -u rồi xem lại diff golden
pnpm build && pnpm check:viewer    # nạp bằng KRPano thật, cần vendor/krpano (hoặc KRPANO_DIR) và Chrome (CHROME_PATH)
```
