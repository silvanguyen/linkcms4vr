import { DynamicModule, Module } from '@nestjs/common'
import { AnalyticsModule } from './analytics/analytics.module'
import { AuthModule } from './auth/auth.module'
import type { AppConfig } from './config/config'
import { ConfigModule } from './config/config.module'
import { DatabaseModule } from './database/database.module'
import { HealthController } from './health.controller'
import { HotspotModule } from './hotspot/hotspot.module'
import { LeadModule } from './lead/lead.module'
import { MediaModule } from './media/media.module'
import { MenuModule } from './menu/menu.module'
import { OrganizationModule } from './organization/organization.module'
import { ProjectModule } from './project/project.module'
import { PublishModule } from './publish/publish.module'
import { SkinModule } from './skin/skin.module'
import { UserModule } from './user/user.module'

/** Mọi module đã đăng ký sẵn ở đây; nhánh song song chỉ sửa thư mục module của mình */
@Module({})
export class AppModule {
  static forRoot(config: AppConfig): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot(config),
        DatabaseModule,
        AuthModule,
        OrganizationModule,
        UserModule,
        MediaModule,
        ProjectModule,
        MenuModule,
        HotspotModule,
        SkinModule,
        PublishModule,
        LeadModule,
        AnalyticsModule,
      ],
      controllers: [HealthController],
    }
  }
}
