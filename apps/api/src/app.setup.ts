import type { NestExpressApplication } from '@nestjs/platform-express'
import cookieParser from 'cookie-parser'
import type { Request } from 'express'
import helmet from 'helmet'
import { ErrorFilter } from './common/error.filter'
import type { AppConfig } from './config/config'

/** Cấu hình HTTP dùng chung cho main.ts và test */
export function setupApp(app: NestExpressApplication, config: AppConfig): void {
  app.set('trust proxy', config.trustProxy)
  app.use(helmet())
  app.use(cookieParser())
  app.setGlobalPrefix('api/v1')
  app.useGlobalFilters(new ErrorFilter())
  // Admin được gửi cookie; viewer chỉ gọi được /public, không cookie
  app.enableCors((request: Request, callback: (error: Error | null, options: object) => void) => {
    const publicRoute = request.path.startsWith('/api/v1/public/')
    callback(null, {
      origin: publicRoute ? [config.viewerUrl] : [config.adminUrl],
      credentials: !publicRoute,
      maxAge: 600,
    })
  })
}
