import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { CurrentCommunity } from '../../common/decorators/current-community.decorator.js';
import { RequireCommunityPermission } from '../../common/decorators/require-community-permission.decorator.js';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { CommunityAdminGuard } from '../../common/guards/community-admin.guard.js';
import type { Paginated } from '../../common/utils/paginate.js';
import type { Community } from '../communities/entities/community.entity.js';
import { CommunityPermission } from './community-permission.js';
import { ApplicationListQueryDto } from './dto/application-list-query.dto.js';
import {
  type ApplicationResponse,
  type MemberResponse,
  toApplicationResponse,
  toMemberResponse,
} from './dto/membership-responses.dto.js';
import { MembershipsService } from './memberships.service.js';

/**
 * Yönetim panelinde başvurular ve üyeler (plan 7.5). Hepsi MEMBERS izni ister:
 * başvuru cevapları kişisel veridir, izni olmayan yöneticiye dönmez (plan 3.4).
 */
@Controller('manage/:communitySlug')
@UseGuards(CommunityAdminGuard)
@RequireCommunityPermission(CommunityPermission.Members)
export class ManageMembersController {
  constructor(private readonly memberships: MembershipsService) {}

  @Get('applications')
  async applications(
    @CurrentCommunity() community: Community,
    @Query() query: ApplicationListQueryDto,
  ): Promise<Paginated<ApplicationResponse>> {
    const page = await this.memberships.findApplications(
      community.id,
      query.status,
      query,
    );
    return { ...page, items: page.items.map(toApplicationResponse) };
  }

  @Get('members')
  async members(
    @CurrentCommunity() community: Community,
    @Query() query: PaginationQueryDto,
  ): Promise<Paginated<MemberResponse>> {
    const page = await this.memberships.findMembers(community.id, query);
    return { ...page, items: page.items.map(toMemberResponse) };
  }
}
