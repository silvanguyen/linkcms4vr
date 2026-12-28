# CMS4VR: Database

PostgreSQL + Prisma. M01 tạo **toàn bộ** bảng trong migration đầu tiên. Sau đó chỉ thêm cột nullable hoặc có default.

## Quy ước

- Model `PascalCase`, field `camelCase`, tên bảng/cột trong DB `snake_case` (`@@map`, `@map`).
- Mọi bảng có `id uuid` (v7), `createdAt`, `updatedAt` (không liệt kê lại dưới đây). Bảng nối dùng khóa chính kép.
- `?` = nullable. `LS` = `jsonb` chứa `LocalizedString`. `FK→X (cascade|restrict|null)` = hành vi khi xóa X.
- **Cách ly tổ chức:** bảng nghiệp vụ có `organizationId`. Khóa ngoại giữa hai bảng nghiệp vụ là **khóa kép**
  `(xId, organizationId) → X(id, organizationId)` (X có `UNIQUE(id, organizationId)`), để database tự chặn liên kết chéo
  tổ chức. `organizationId` null chỉ dùng cho bản ghi toàn hệ thống (skin, category, menu global); trường hợp đó kiểm ở tầng dữ liệu.
- Quota đếm bằng cột cộng dồn, cập nhật trong transaction có `SELECT ... FOR UPDATE` trên organization.

## Tổ chức và người dùng

| Bảng | Cột | Ràng buộc, index |
|---|---|---|
| `Organization` | `name`, `slug`, `status` (ACTIVE, SUSPENDED), `storageQuotaBytes bigint`, `storageUsedBytes bigint`, `projectQuota int`, `providerBranding jsonb?` | `UNIQUE(slug)` |
| `User` | `email citext`, `passwordHash?`, `name`, `role` (SUPER_ADMIN, ADMIN, EDITOR, CLIENT), `organizationId?`, `status` (INVITED, ACTIVE, DISABLED), `locale`, `lastLoginAt?` | `UNIQUE(email)`; CHECK `(role = 'CLIENT') = (organizationId IS NOT NULL)`; FK→Organization (restrict) |
| `RefreshToken` | `userId`, `familyId`, `tokenHash`, `expiresAt`, `revokedAt?`, `replacedById?`, `userAgent?` | `UNIQUE(tokenHash)`; index `(userId)`, `(familyId)`; FK→User (cascade) |
| `Invite` | `userId`, `tokenHash`, `expiresAt`, `acceptedAt?` | `UNIQUE(tokenHash)`; FK→User (cascade) |
| `LoginAttempt` | `email`, `ipHash`, `success` | index `(email, createdAt)`, `(ipHash, createdAt)` |
| `AuditLog` | `actorId?`, `organizationId?`, `action`, `entityType`, `entityId`, `data jsonb` | index `(organizationId, createdAt)`; không chứa license, token |

## Danh mục, menu

| Bảng | Cột | Ràng buộc, index |
|---|---|---|
| `Category` | `organizationId?`, `parentId?`, `name LS`, `slug`, `position int` | `UNIQUE NULLS NOT DISTINCT(organizationId, parentId, slug)`; FK parent (restrict); chống vòng lặp ở service |
| `Menu` | `organizationId?`, `projectId?`, `baseMenuId?`, `name` | `UNIQUE(projectId)` khi không null; CHECK `projectId IS NULL OR organizationId IS NOT NULL`; `baseMenuId` FK→Menu (null): menu global bị ghi đè |
| `MenuItem` | `menuId`, `parentId?`, `label LS`, `icon?`, `action jsonb?`, `position int`, `hidden bool`, `sceneId?` | index `(menuId, parentId, position)`; FK→Menu (cascade), parent (cascade); `sceneId` FK→Scene (null) để đánh dấu mục hỏng khi `action.type = loadScene` mà `sceneId` null |

Project không có `Menu` riêng thì dùng menu global mặc định: đổi global là cập nhật ngay.

## Media

| Bảng | Cột | Ràng buộc, index |
|---|---|---|
| `MediaFolder` | `organizationId`, `parentId?`, `name` | `UNIQUE NULLS NOT DISTINCT(organizationId, parentId, name)` |
| `Media` | `organizationId`, `folderId?`, `type` (PANORAMA, IMAGE, ICON, VIDEO, AUDIO), `status` (UPLOADING, QUEUED, PROCESSING, READY, FAILED), `name`, `alt LS?`, `tags text[]`, `mimeType`, `sizeBytes bigint`, `derivedBytes bigint`, `width?`, `height?`, `durationSec?`, `storageKey`, `checksum?`, `meta jsonb` (cấu hình `<image>`, preview, thumb), `errorCode?`, `errorDetail?`, `createdById?` | `UNIQUE(storageKey)`; index `(organizationId, type, createdAt)`, GIN `tags`. `errorDetail` chỉ Admin thấy |
| `UploadSession` | `organizationId`, `mediaId`, `uploadKey`, `partSize`, `totalSize bigint`, `receivedParts int[]`, `expiresAt` | FK→Media (cascade); dọn khi hết hạn |
| `MediaUsage` | `mediaId`, `ownerType` (SCENE, HOTSPOT, HOTSPOT_STYLE, MENU_ITEM, ROOM, PROJECT, PROJECT_VERSION), `ownerId`, `organizationId` | PK `(mediaId, ownerType, ownerId)`; FK→Media (**restrict**): chặn xóa media đang dùng, kể cả bởi bản đã publish |

Media nằm trong JSON (action gallery, skin params) cũng phải ghi `MediaUsage` khi lưu.

## Skin

| Bảng | Cột | Ràng buộc, index |
|---|---|---|
| `Skin` | `organizationId?`, `slug`, `name`, `builtin bool`, `clonedFromId?`, `currentVersionId?`, `thumbnailKey?`, `archivedAt?` | `UNIQUE(slug)`; `organizationId` null = dùng chung; `builtin` = chỉ đọc |
| `SkinVersion` | `skinId`, `number int`, `status` (DRAFT, RELEASED), `manifest jsonb`, `files jsonb` (path → nội dung chữ hoặc `{ base64 }`, tối đa 5 MB cả gói), `note?`, `createdById?` | `UNIQUE(skinId, number)`; FK→Skin (cascade); bản RELEASED bất biến |

## Project, scene, hotspot

| Bảng | Cột | Ràng buộc, index |
|---|---|---|
| `Project` | `organizationId`, `categoryId?`, `slug`, `title LS`, `description LS`, `status` (DRAFT, PUBLISHED, ARCHIVED), `selfService bool default false`, `defaultLocale`, `locales text[]`, `startSceneId?`, `skinId`, `skinVersionId?` (null = theo bản mới nhất), `skinParams jsonb`, `branding jsonb`, `seo jsonb`, `plugins jsonb`, `advancedXml?`, `allowedEmbedDomains text[]`, `activeVersionId?`, `createdById`, `revision int`, `deletedAt?` | `UNIQUE(slug)` (URL `/t/:slug`); `UNIQUE(id, organizationId)`; index `(organizationId, status)`. Trigger: không cho đổi `selfService` từ true về false |
| `ProjectMember` | `projectId`, `userId`, `access` (VIEW, EDIT) | PK `(projectId, userId)`; cascade. Client phải cùng organization (kiểm ở service) |
| `Scene` | `organizationId`, `projectId`, `mediaId`, `categoryId?`, `name LS`, `position int`, `enabled bool`, `view jsonb`, `mapPosition jsonb?`, `advancedXml?`, `revision int` | `UNIQUE(id, organizationId)`; index `(projectId, position)`; FK kép→Project (cascade), →Media (restrict) |
| `HotspotStyle` | `organizationId`, `projectId?`, `name`, `config jsonb` | `projectId` null = preset của tổ chức |
| `Hotspot` | `organizationId`, `sceneId`, `styleId?`, `type` (IMAGE, TEXT, POLYGON, VIDEO, AUDIO), `ath float8`, `atv float8`, `props jsonb`, `action jsonb?`, `targetSceneId?`, `roomId?`, `position int`, `revision int` | index `(sceneId, position)`; FK kép→Scene (cascade); `targetSceneId` FK→Scene (null); CHECK `ath` −180..180, `atv` −90..90 |

`props` và `action` được validate bằng schema Zod của `Hotspot` trước khi ghi.

## Xuất bản

| Bảng | Cột | Ràng buộc, index |
|---|---|---|
| `ProjectVersion` | `organizationId`, `projectId`, `number int`, `status` (QUEUED, BUILDING, READY, FAILED), `note?`, `document jsonb` (`TourDocument`), `storagePrefix`, `target` (LOCAL, S3), `sizeBytes bigint`, `errorCode?`, `errorDetail?`, `publishedById`, `publishedAt?` | `UNIQUE(projectId, number)`; FK kép→Project (cascade). `Project.activeVersionId` FK→ProjectVersion (null). Bản READY bất biến |

Hàng đợi dùng schema `pgboss` do thư viện tự quản, không khai trong Prisma.

## Khách sạn, lead

| Bảng | Cột | Ràng buộc, index |
|---|---|---|
| `Room` | `organizationId`, `projectId`, `sceneId?`, `kind` (ROOM, APARTMENT, AMENITY), `name LS`, `description LS`, `priceAmount numeric(14,2)?`, `currency char(3)?`, `priceUnit?`, `areaM2 numeric(8,2)?`, `capacity?`, `view LS?`, `features jsonb`, `openingHours LS?`, `attributes jsonb`, `position int` | index `(projectId, position)`; FK kép→Project (cascade); `sceneId` FK (null) |
| `RoomMedia` | `roomId`, `mediaId`, `organizationId`, `position int` | PK `(roomId, mediaId)`; FK→Room (cascade), →Media (restrict) |
| `LeadForm` | `organizationId`, `projectId`, `type` (BOOKING, CONTACT), `fields jsonb`, `notifyEmails text[]`, `webhookUrl?`, `webhookSecretEnc?`, `consentText LS`, `active bool` | `UNIQUE(projectId, type)` |
| `Lead` | `organizationId`, `projectId`, `formId?`, `roomId?`, `type`, `status` (NEW, CONTACTED, WON, LOST, SPAM), `name`, `email?`, `phone?`, `checkIn date?`, `checkOut date?`, `message?`, `data jsonb`, `consentAt`, `locale` | index `(organizationId, projectId, createdAt)`; FK form, room (null) |
| `LeadNote` | `leadId`, `organizationId`, `authorId?`, `body` | FK→Lead (cascade) |
| `LeadDelivery` | `leadId`, `organizationId`, `channel` (EMAIL, WEBHOOK), `status` (PENDING, SENT, FAILED), `attempts int`, `lastError?` | index `(status, createdAt)` |

## Analytics

| Bảng | Cột | Ràng buộc, index |
|---|---|---|
| `AnalyticsEvent` | `id bigserial`, `organizationId`, `projectId`, `sessionId`, `type` (TOUR_OPEN, SCENE_VIEW, SCENE_TIME, HOTSPOT_CLICK, FORM_SUBMIT), `sceneId?`, `hotspotId?`, `durationMs?`, `device`, `referrerHost?`, `occurredAt` | index `(projectId, occurredAt)`, BRIN `occurredAt`; **không FK** tới scene/hotspot (giữ số liệu khi xóa); FK→Project (cascade); không lưu IP |
| `AnalyticsDaily` | `organizationId`, `projectId`, `date`, `metric`, `dimension`, `value bigint`, `totalMs bigint` | PK `(projectId, date, metric, dimension)` |

## Cấu hình

| Bảng | Cột |
|---|---|
| `SystemSetting` | `key` (PK), `value jsonb`. Không chứa license hay mật khẩu SMTP/S3 (nằm trong env) |
