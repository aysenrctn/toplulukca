import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { CurrentCommunity } from '../../common/decorators/current-community.decorator.js';
import { CurrentPermissions } from '../../common/decorators/current-permissions.decorator.js';
import {
  AnyCommunityAdmin,
  RequireCommunityPermission,
} from '../../common/decorators/require-community-permission.decorator.js';
import { CommunityAdminGuard } from '../../common/guards/community-admin.guard.js';
import { CommunityPermission } from '../memberships/community-permission.js';
import type { ApplicationQuestion } from './application-question.js';
import { CommunitiesService } from './communities.service.js';
import {
  type CommunityOverviewResponse,
  toQuestions,
} from './dto/community-responses.dto.js';
import { UpdateCommunityDto } from './dto/update-community.dto.js';
import type { Community } from './entities/community.entity.js';

/** Topluluğun kendi sayfasının yönetimi (plan 7.4). */
@Controller('manage/:communitySlug')
@UseGuards(CommunityAdminGuard)
export class ManageCommunityController {
  constructor(private readonly communities: CommunitiesService) {}

  /** Panel özeti: her yöneticiye açık, içeriği izinlerine göre daralır (plan 3.4). */
  @Get('overview')
  @AnyCommunityAdmin()
  overview(
    @CurrentCommunity() community: Community,
    @CurrentPermissions() permissions: CommunityPermission[],
  ): Promise<CommunityOverviewResponse> {
    return this.communities.getOverview(community.id, permissions);
  }

  @Patch('community')
  @RequireCommunityPermission(CommunityPermission.Community)
  async update(
    @CurrentCommunity() community: Community,
    @Body() dto: UpdateCommunityDto,
  ): Promise<{ applicationQuestions: ApplicationQuestion[] }> {
    const applicationQuestions =
      dto.applicationQuestions === undefined
        ? toQuestions(community.applicationQuestions)
        : await this.communities.updateApplicationQuestions(
            community,
            dto.applicationQuestions,
          );
    return { applicationQuestions };
  }
}
