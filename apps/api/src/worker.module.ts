import { DynamicModule, Module } from '@nestjs/common'
import type { AppConfig } from './config/config'
import { ConfigModule } from './config/config.module'
import { DatabaseModule } from './database/database.module'
import { CleanupService } from './worker/cleanup.service'

@Module({})
export class WorkerModule {
  static forRoot(config: AppConfig): DynamicModule {
    return {
      module: WorkerModule,
      imports: [ConfigModule.forRoot(config), DatabaseModule],
      providers: [CleanupService],
    }
  }
}
