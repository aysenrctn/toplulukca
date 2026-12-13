import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { User } from '../users/entities/user.entity.js';
import { ApplyDto } from './dto/apply.dto.js';
import {
  type ViewerMembershipResponse,
  toViewerMembershipResponse,
} from './dto/membership-responses.dto.js';
import { MembershipsService } from './memberships.service.js';

/**
 * Kullanıcının bir topluluğa başvurusu ve üyeliği (plan 7.5). Kimin adına işlem
 * yapıldığı yalnızca oturumdan gelir; yolda ya da gövdede kullanıcı kimliği yoktur.
 */
@Controller('communities/:slug')
@UseGuards(JwtAuthGuard)
export class ApplicationsController {
  constructor(private readonly memberships: MembershipsService) {}

  /** Başvurur; yanıt topluluk sayfasındaki `viewer` bloğuyla aynı biçimdedir. */
  @Post('applications')
  async apply(
    @CurrentUser() user: User,
    @Param('slug') slug: string,
    @Body() dto: ApplyDto,
  ): Promise<ViewerMembershipResponse> {
    const state = await this.memberships.apply(user, slug, dto.answers);
    return toViewerMembershipResponse(state);
  }

  /** Bekleyen başvurusunu geri çeker. */
  @Delete('applications/mine')
  @HttpCode(HttpStatus.NO_CONTENT)
  async withdraw(
    @CurrentUser() user: User,
    @Param('slug') slug: string,
  ): Promise<void> {
    await this.memberships.withdrawApplication(user.id, slug);
  }

  /** Topluluktan ayrılır. */
  @Delete('membership')
  @HttpCode(HttpStatus.NO_CONTENT)
  async leave(
    @CurrentUser() user: User,
    @Param('slug') slug: string,
  ): Promise<void> {
    await this.memberships.leave(user.id, slug);
  }
}
