---
id: M01
title: Nền tảng và đăng nhập
deps: [M00]
size: L
status: review
updated: 2026-12-28
---

# M01: Nền tảng và đăng nhập

> Theo quy trình trong `CLAUDE.md`. Bắt đầu: `node scripts/module.mjs start 01`

## Mục tiêu
Dựng monorepo chạy được, có đăng nhập và phân quyền, với sẵn chỗ cắm cho mọi module sau.

## Phạm vi file
Toàn bộ khung dự án, trừ `docs/plan/` và `scripts/module.mjs`.

## Công việc
1. pnpm workspace + Turborepo: `apps/api` (NestJS), `apps/admin` (Next.js, Tailwind, shadcn/ui), `apps/viewer`
   (server nhỏ phục vụ preview và tour đã publish), entry worker thứ hai trong `apps/api`, `packages/{contracts,db,krpano-engine,skin-engine,hotspot-engine}`.
2. `docker-compose.yml`: PostgreSQL và MinIO. `.env.example` đầy đủ, có `ADMIN_PORT`, `API_PORT`, `VIEWER_PORT`,
   `DATABASE_URL` (tên database là `cms4vr`), `KRPANO_DIR` (đường dẫn tuyệt đối). URL giữa các app suy ra từ các cổng này.
3. `packages/contracts`: hiện thực `docs/CONTRACTS.md` bằng Zod. `packages/db`: Prisma với **toàn bộ** schema trong
   `docs/DATABASE.md`, migration đầu tiên, seed (2 organization, tài khoản mỗi role, 1 project mẫu 2 scene).
4. Auth: đăng nhập, access token ngắn hạn + refresh token xoay vòng trong cookie httpOnly, băm argon2, giới hạn số lần thử,
   guard theo role (Super Admin, Admin, Editor, Client) , theo organization và theo project được gán. Trang quản lý organization (hạn mức) và user;
   mời người dùng Client qua link. Lớp truy cập dữ liệu tự lọc theo organization, không dựa vào từng endpoint nhớ lọc.
5. Khung admin: layout, sidebar có sẵn mục cho mọi module (trang trống), form/table/dialog dùng chung, API client
   có kiểu, toast, dark mode, giao diện tiếng Việt. Menu và trang hiển thị theo ma trận quyền; Client có giao diện gọn hơn.
6. Tạo sẵn module Nest và route rỗng cho media, project, menu, hotspot, skin, publish, lead, analytics, đã đăng ký
   trong app, để các nhánh song song không cùng sửa file đăng ký.
7. Script gốc: `pnpm dev`, `pnpm db:migrate`, `pnpm db:seed`, `pnpm check` (lint + typecheck + test + build, chạy song song
   qua Turborepo). Loại `.worktrees/` khỏi lint, test và watch. GitHub Actions chạy `pnpm check`.

## Nghiệm thu
- [ ] Máy mới: clone, copy `.env`, `docker compose up -d`, migrate, seed, `pnpm dev` là đăng nhập được
- [ ] Test phân quyền: mỗi role chỉ vào được đúng phần của mình; Client của tổ chức A không chạm được dữ liệu của B
- [ ] Hai worktree chạy `pnpm dev` cùng lúc không đụng cổng hay database
- [ ] `pnpm check` và CI đều xanh, CI không cần có KRPano
