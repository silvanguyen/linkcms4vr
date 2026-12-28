import type { SkinFiles } from '@cms4vr/contracts'
import { findRootDir, type RequestScope } from '@cms4vr/db'
import { readSkinDir, SkinError, validateSkin } from '@cms4vr/skin-engine'
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { ScopedDbService } from '../database/scoped-db.service'
import { serializable } from './serializable'

/** Việc của hệ thống khi khởi động, không có người dùng nào đứng sau */
const SYSTEM: RequestScope = { userId: '', role: 'SUPER_ADMIN' }

/** Đưa skins/<slug>/ của repo vào database. Nội dung đổi thì thành phiên bản mới; bản cũ giữ nguyên cho tour đang ghim. */
@Injectable()
export class BuiltinSkinsService implements OnApplicationBootstrap {
  private readonly logger = new Logger('BuiltinSkins')

  constructor(private readonly dbs: ScopedDbService) {}

  async onApplicationBootstrap(): Promise<void> {
    const root = join(findRootDir(), 'skins')
    if (!existsSync(root)) return this.logger.warn(`Không thấy thư mục ${root}, bỏ qua skin có sẵn`)
    for (const entry of readdirSync(root, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue
      try {
        await this.sync(entry.name, readSkinDir(join(root, entry.name)))
      } catch (error) {
        // Một skin hỏng không được làm API ngừng chạy
        const detail = error instanceof SkinError ? JSON.stringify(error.issues) : ''
        this.logger.error(`Không nạp được skin "${entry.name}": ${String(error)} ${detail}`)
      }
    }
  }

  async sync(slug: string, files: SkinFiles): Promise<void> {
    const manifest = validateSkin(files)
    if (manifest.slug !== slug) throw new Error(`slug trong skin.json là "${manifest.slug}", khác tên thư mục`)
    await serializable(this.dbs.for(SYSTEM), async (tx) => {
      const skin =
        (await tx.skin.findUnique({ where: { slug }, include: { currentVersion: true } })) ??
        (await tx.skin.create({ data: { slug, name: manifest.name, builtin: true }, include: { currentVersion: true } }))
      if (!skin.builtin) throw new Error('slug đang được dùng bởi một skin tự tạo')
      if (skin.currentVersion && isDeepStrictEqual(skin.currentVersion.files, files)) return
      const last = await tx.skinVersion.aggregate({ where: { skinId: skin.id }, _max: { number: true } })
      const version = await tx.skinVersion.create({
        data: { skinId: skin.id, number: (last._max.number ?? 0) + 1, status: 'RELEASED', manifest, files, note: `Phiên bản ${manifest.version}` },
      })
      await tx.skin.update({ where: { id: skin.id }, data: { name: manifest.name, currentVersionId: version.id } })
    })
  }
}
