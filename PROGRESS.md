# Tiến độ CMS4VR: 2/13 module

> File tự sinh bởi `scripts/module.mjs`. Không sửa tay.

**Có thể chạy ngay:** M02 Media Library và xử lý panorama · M03 KRPano Engine sinh XML · M04 Skin Engine

| Mã | Module | Trạng thái | Phụ thuộc | Cỡ | Cập nhật |
|---|---|---|---|---|---|
| M00 | [Kiến trúc và hợp đồng](docs/plan/M00-architecture.md) | ✅ Xong | - | M | 2026-12-28 |
| M01 | [Nền tảng và đăng nhập](docs/plan/M01-foundation.md) | ✅ Xong | M00 | L | 2026-12-28 |
| M02 | [Media Library và xử lý panorama](docs/plan/M02-media.md) | ⬜ Chờ | M01 | L | - |
| M03 | [KRPano Engine sinh XML](docs/plan/M03-krpano-engine.md) | ⬜ Chờ | M01 | M | - |
| M04 | [Skin Engine](docs/plan/M04-skin-engine.md) | ⬜ Chờ | M01 | L | - |
| M05 | [Project, Panorama và Preview](docs/plan/M05-projects.md) | ⬜ Chờ | M02, M03, M04 | L | - |
| M06 | [Danh mục và Menu](docs/plan/M06-menus.md) | ⬜ Chờ | M05 | S | - |
| M07 | [Hotspot Visual Editor](docs/plan/M07-hotspot-editor.md) | ⬜ Chờ | M05 | L | - |
| M08 | [Skin Studio và skin mẫu](docs/plan/M08-skin-studio.md) | ⬜ Chờ | M05 | L | - |
| M09 | [Viewer và Xuất bản](docs/plan/M09-publish.md) | ⬜ Chờ | M05 | L | - |
| M10 | [Khách sạn, Booking và đa ngôn ngữ](docs/plan/M10-hospitality.md) | ⬜ Chờ | M06, M07, M08, M09 | L | - |
| M11 | [Analytics](docs/plan/M11-analytics.md) | ⬜ Chờ | M09 | S | - |
| M12 | [Hoàn thiện, triển khai và tài liệu](docs/plan/M12-release.md) | ⬜ Chờ | M10, M11 | L | - |

```mermaid
flowchart LR
  M00["M00 Kiến trúc và hợp đồng"]:::done
  M01["M01 Nền tảng và đăng nhập"]:::done
  M02["M02 Media Library và xử lý panorama"]:::todo
  M03["M03 KRPano Engine sinh XML"]:::todo
  M04["M04 Skin Engine"]:::todo
  M05["M05 Project, Panorama và Preview"]:::todo
  M06["M06 Danh mục và Menu"]:::todo
  M07["M07 Hotspot Visual Editor"]:::todo
  M08["M08 Skin Studio và skin mẫu"]:::todo
  M09["M09 Viewer và Xuất bản"]:::todo
  M10["M10 Khách sạn, Booking và đa ngôn ngữ"]:::todo
  M11["M11 Analytics"]:::todo
  M12["M12 Hoàn thiện, triển khai và tài liệu"]:::todo
  M00 --> M01
  M01 --> M02
  M01 --> M03
  M01 --> M04
  M02 --> M05
  M03 --> M05
  M04 --> M05
  M05 --> M06
  M05 --> M07
  M05 --> M08
  M05 --> M09
  M06 --> M10
  M07 --> M10
  M08 --> M10
  M09 --> M10
  M09 --> M11
  M10 --> M12
  M11 --> M12
  classDef todo fill:#eee,stroke:#999,color:#333
  classDef doing fill:#cfe2ff,stroke:#0d6efd,color:#052c65
  classDef review fill:#fff3cd,stroke:#cc9a06,color:#664d03
  classDef done fill:#d1e7dd,stroke:#198754,color:#0a3622
```
