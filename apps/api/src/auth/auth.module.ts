import { Global, Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { JwtModule } from '@nestjs/jwt'
import { APP_CONFIG, type AppConfig } from '../config/config'
import { AuthController } from './auth.controller'
import { AuthGuard } from './auth.guard'
import { AuthService } from './auth.service'
import { OriginGuard } from './origin.guard'
import { ProjectAccessGuard } from './project-access.guard'
import { SessionService } from './session.service'

@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => ({
        secret: config.jwtSecret,
        signOptions: { expiresIn: '15m', algorithm: 'HS256' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    SessionService,
    OriginGuard,
    ProjectAccessGuard,
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [SessionService, ProjectAccessGuard],
})
export class AuthModule {}
