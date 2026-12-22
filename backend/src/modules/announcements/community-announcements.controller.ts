import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard.js';
import type { User } from '../users/entities/user.entity.js';
import { AnnouncementsService } from './announcements.service.js';
import type { AnnouncementListResponse } from './dto/announcement-responses.dto.js';

/** Topluluk sayfasındaki duyurular (plan 7.6): herkese açık, üyeye hepsi. */
@Controller('communities/:slug/announcements')
export class CommunityAnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  findAll(
    @Param('slug') slug: string,
    @Query() query: PaginationQueryDto,
    @CurrentUser() user: User | null,
  ): Promise<AnnouncementListResponse> {
    return this.announcements.findPublic(slug, query, user?.id ?? null);
  }
}
