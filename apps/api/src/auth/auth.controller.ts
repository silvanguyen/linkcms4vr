import { AcceptInviteRequest, LoginRequest, type AuthResponse, type Me } from '@cms4vr/contracts'
import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res, UseGuards } from '@nestjs/common'
import type { CookieOptions, Request, Response } from 'express'
import { ApiError } from '../common/api-error'
import { ZodPipe } from '../common/zod.pipe'
import { APP_CONFIG, type AppConfig } from '../config/config'
import { AuthService } from './auth.service'
import { CurrentUser, Public } from './decorators'
import { OriginGuard } from './origin.guard'
import { REFRESH_TTL_MS, SessionService, type Session } from './session.service'

/** Cookie không phân biệt cổng, nên gắn cổng vào tên để các worktree không đè phiên của nhau */
export const refreshCookieName = (config: AppConfig) => `cms4vr_rt_${config.apiPort}`

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  private cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.apiUrl.startsWith('https:'),
      path: '/api/v1/auth',
    }
  }

  private readCookie(request: Request): string | undefined {
    const value: unknown = request.cookies?.[refreshCookieName(this.config)]
    return typeof value === 'string' ? value : undefined
  }

  private send(response: Response, { refreshToken, ...body }: Session): AuthResponse {
    response.cookie(refreshCookieName(this.config), refreshToken, {
      ...this.cookieOptions(),
      maxAge: REFRESH_TTL_MS,
    })
    response.setHeader('Cache-Control', 'no-store')
    return body
  }

  @Public()
  @UseGuards(OriginGuard)
  @Post('login')
  @HttpCode(200)
  async login(
    @Body(new ZodPipe(LoginRequest)) body: LoginRequest,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponse> {
    return this.send(response, await this.auth.login(body, request.ip ?? '', request.headers['user-agent']))
  }

  @Public()
  @UseGuards(OriginGuard)
  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response): Promise<AuthResponse> {
    const token = this.readCookie(request)
    if (!token) throw new ApiError('UNAUTHENTICATED', 'Chưa đăng nhập')
    return this.send(response, await this.sessions.rotate(token, request.headers['user-agent']))
  }

  @Public()
  @UseGuards(OriginGuard)
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response): Promise<void> {
    const token = this.readCookie(request)
    if (token) await this.sessions.end(token)
    response.clearCookie(refreshCookieName(this.config), this.cookieOptions())
  }

  @Public()
  @UseGuards(OriginGuard)
  @Post('accept-invite')
  @HttpCode(200)
  async acceptInvite(
    @Body(new ZodPipe(AcceptInviteRequest)) body: AcceptInviteRequest,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponse> {
    return this.send(response, await this.auth.acceptInvite(body, request.headers['user-agent']))
  }

  @Get('me')
  me(@CurrentUser() user: Me): Me {
    return user
  }
}
