import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard.js';
import { RateLimit } from '../../common/rate-limit/rate-limit.decorator.js';
import { SessionService } from '../../common/session/session.service.js';
import {
  type UserResponse,
  toUserResponse,
} from '../users/dto/user-response.dto.js';
import { User } from '../users/entities/user.entity.js';
import { AuthService } from './auth.service.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { VerifyEmailDto } from './dto/verify-email.dto.js';

/** Plan 7.2. Oturum cookie ile taşınır; yanıt gövdesinde token dönmez. */
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly session: SessionService,
  ) {}

  /** Hesap açar, oturum başlatır ve doğrulama e-postası gönderir. */
  @Post('register')
  @RateLimit('register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<UserResponse> {
    const user = await this.auth.register(dto);
    await this.session.start(response, user);
    return toUserResponse(user);
  }

  @Post('login')
  @RateLimit('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<UserResponse> {
    const user = await this.auth.login(dto);
    await this.session.start(response, user);
    return toUserResponse(user);
  }

  /**
   * Cookie'yi siler ve kullanıcının tüm cihazlardaki oturumlarını geçersiz kılar.
   * Oturum yoksa (süresi dolmuş ya da geçersiz cookie) yalnızca cookie silinir; yanıt yine 204'tür,
   * böylece frontend çıkışı her durumda aynı şekilde ele alır.
   */
  @Post('logout')
  @UseGuards(OptionalJwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @CurrentUser() user: User | null,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    if (user) await this.auth.invalidateSessions(user.id);
    this.session.end(response);
  }

  /** Oturumdaki kullanıcı. */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: User): UserResponse {
    return toUserResponse(user);
  }

  /** Sıfırlama bağlantısı gönderir. E-posta kayıtlı olsun olmasın yanıt aynıdır. */
  @Post('forgot-password')
  @RateLimit('forgot-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async forgotPassword(@Body() dto: ForgotPasswordDto): Promise<void> {
    await this.auth.requestPasswordReset(dto.email);
  }

  /** Token + yeni şifre. Oturum başlatmaz; kullanıcı yeni şifresiyle giriş yapar. */
  @Post('reset-password')
  @RateLimit('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetPassword(@Body() dto: ResetPasswordDto): Promise<void> {
    await this.auth.resetPassword(dto.token, dto.password);
  }

  /** E-postadaki bağlantıyla adresi doğrular. Giriş gerekmez: bağlantı başka cihazda açılabilir. */
  @Post('verify-email')
  @HttpCode(HttpStatus.NO_CONTENT)
  async verifyEmail(@Body() dto: VerifyEmailDto): Promise<void> {
    await this.auth.verifyEmail(dto.token);
  }

  /** Oturumdaki kullanıcıya doğrulama e-postasını yeniden gönderir. */
  @Post('resend-verification')
  @UseGuards(JwtAuthGuard)
  @RateLimit('resend-verification')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resendVerification(@CurrentUser() user: User): Promise<void> {
    await this.auth.sendEmailVerification(user);
  }
}
