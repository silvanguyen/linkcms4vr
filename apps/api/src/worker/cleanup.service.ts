import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common'
import { SystemDb } from '../database/system-db'

const DAY = 24 * 60 * 60 * 1000

/** Dọn dữ liệu đăng nhập hết hạn. M02 thêm pg-boss và các job xử lý ảnh vào worker này. */
@Injectable()
export class CleanupService implements OnApplicationBootstrap, OnModuleDestroy {
  private timer?: NodeJS.Timeout

  constructor(private readonly system: SystemDb) {}

  onApplicationBootstrap(): void {
    const run = () => this.run().catch((error: unknown) => new Logger('Cleanup').error(String(error)))
    void run()
    this.timer = setInterval(run, DAY / 24)
  }

  onModuleDestroy(): void {
    clearInterval(this.timer)
  }

  async run(now = new Date()): Promise<void> {
    const db = this.system.client
    await db.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - DAY) } } })
    await db.refreshToken.deleteMany({ where: { expiresAt: { lt: now } } })
    await db.invite.deleteMany({ where: { acceptedAt: null, expiresAt: { lt: now } } })
  }
}
