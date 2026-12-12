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
import { RateLimit } from '../../common/rate-limit/rate-limit.decorator.js';
import { SessionService } from '../../common/session/session.service.js';
import {
  type UserResponse,
  toUserResponse,
} from '../users/dto/user-response.dto.js';
import { User } from '../users/entities/user.entity.js';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

/** Plan 7.2. Oturum cookie ile taşınır; yanıt gövdesinde token dönmez. */
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly session: SessionService,
  ) {}

  /** Hesap açar ve oturum başlatır. */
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

  /** Cookie'yi siler ve kullanıcının tüm cihazlardaki oturumlarını geçersiz kılar. */
  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @CurrentUser() user: User,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.invalidateSessions(user.id);
    this.session.end(response);
  }

  /** Oturumdaki kullanıcı. */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: User): UserResponse {
    return toUserResponse(user);
  }
}
