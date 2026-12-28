import { createPrismaClient, type PrismaClient } from '@cms4vr/db'
import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common'
import { APP_CONFIG, type AppConfig } from '../config/config'

/**
 * Kết nối KHÔNG lọc theo organization. Chỉ auth (chưa biết người dùng là ai) và worker được dùng;
 * ESLint chặn import file này từ module nghiệp vụ.
 */
@Injectable()
export class SystemDb implements OnModuleDestroy {
  readonly client: PrismaClient

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.client = createPrismaClient(config.databaseUrl)
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect()
  }
}
