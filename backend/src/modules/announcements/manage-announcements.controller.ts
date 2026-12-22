import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentCommunity } from '../../common/decorators/current-community.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RequireCommunityPermission } from '../../common/decorators/require-community-permission.decorator.js';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { CommunityAdminGuard } from '../../common/guards/community-admin.guard.js';
import type { Paginated } from '../../common/utils/paginate.js';
import type { Community } from '../communities/entities/community.entity.js';
import { CommunityPermission } from '../memberships/community-permission.js';
import type { User } from '../users/entities/user.entity.js';
import { AnnouncementsService } from './announcements.service.js';
import type { ManagedAnnouncementResponse } from './dto/announcement-responses.dto.js';
import {
  CreateAnnouncementDto,
  UpdateAnnouncementDto,
} from './dto/announcement-write.dto.js';
import { AnnouncementStatus } from './entities/announcement.entity.js';

/** Topluluğun duyuru yönetimi (plan 7.6): `ANNOUNCEMENTS` izni gerekir. */
@Controller('manage/:communitySlug/announcements')
@UseGuards(CommunityAdminGuard)
@RequireCommunityPermission(CommunityPermission.Announcements)
export class ManageAnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}

  /** Yayından kaldırılanlar dahil. */
  @Get()
  findAll(
    @CurrentCommunity() community: Community,
    @Query() query: PaginationQueryDto,
  ): Promise<Paginated<ManagedAnnouncementResponse>> {
    return this.announcements.findPage(community.id, query);
  }

  /** Düzenleme formu için tek duyuru. */
  @Get(':id')
  findOne(
    @CurrentCommunity() community: Community,
    @Param('id') id: string,
  ): Promise<ManagedAnnouncementResponse> {
    return this.announcements.findOne(community.id, id);
  }

  @Post()
  create(
    @CurrentCommunity() community: Community,
    @CurrentUser() user: User,
    @Body() dto: CreateAnnouncementDto,
  ): Promise<ManagedAnnouncementResponse> {
    return this.announcements.create(community.id, user.id, dto);
  }

  @Patch(':id')
  update(
    @CurrentCommunity() community: Community,
    @Param('id') id: string,
    @Body() dto: UpdateAnnouncementDto,
  ): Promise<ManagedAnnouncementResponse> {
    return this.announcements.update(community.id, id, dto);
  }

  @Post(':id/unpublish')
  @HttpCode(HttpStatus.OK)
  unpublish(
    @CurrentCommunity() community: Community,
    @Param('id') id: string,
  ): Promise<ManagedAnnouncementResponse> {
    return this.announcements.setStatus(
      community.id,
      id,
      AnnouncementStatus.Unpublished,
    );
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  publish(
    @CurrentCommunity() community: Community,
    @Param('id') id: string,
  ): Promise<ManagedAnnouncementResponse> {
    return this.announcements.setStatus(
      community.id,
      id,
      AnnouncementStatus.Published,
    );
  }
}
