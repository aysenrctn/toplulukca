import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RateLimit } from '../../common/rate-limit/rate-limit.decorator.js';
import { SessionService } from '../../common/session/session.service.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import {
  type ManagedCommunityResponse,
  toManagedCommunityResponse,
} from './dto/managed-community-response.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { type UserResponse, toUserResponse } from './dto/user-response.dto.js';
import { User } from './entities/user.entity.js';
import { UsersService } from './users.service.js';

/**
 * Plan 7.3. Bütün uçlar oturumdaki kullanıcının kendi hesabı içindir; yolda kullanıcı
 * kimliği yoktur, bu yüzden başka birinin hesabına bu uçlardan ulaşılamaz.
 */
@Controller('me')
@UseGuards(JwtAuthGuard)
export class MeController {
  constructor(
    private readonly usersService: UsersService,
    private readonly session: SessionService,
  ) {}

  /** Kendi profili. */
  @Get()
  profile(@CurrentUser() user: User): UserResponse {
    return toUserResponse(user);
  }

  /** Ad, telefon, şehir ve e-posta bildirim tercihi. */
  @Patch()
  async updateProfile(
    @CurrentUser() user: User,
    @Body() dto: UpdateProfileDto,
  ): Promise<UserResponse> {
    return toUserResponse(await this.usersService.updateProfile(user.id, dto));
  }

  /**
   * Mevcut şifreyle şifre değiştirir. İsteği yapan cihaz yeni cookie alır ve
   * oturumu sürer; diğer cihazlardaki oturumlar düşer.
   */
  @Patch('password')
  @RateLimit('change-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async changePassword(
    @CurrentUser() user: User,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const updated = await this.usersService.changePassword(user.id, dto);
    await this.session.start(response, updated);
  }

  /** Yönetim panelindeki topluluk seçimi için: kullanıcının yönettiği topluluklar. */
  @Get('managed-communities')
  async managedCommunities(
    @CurrentUser() user: User,
  ): Promise<{ items: ManagedCommunityResponse[] }> {
    const communities = await this.usersService.findManagedCommunities(user.id);
    return { items: communities.map(toManagedCommunityResponse) };
  }
}
