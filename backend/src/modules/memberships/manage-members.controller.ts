import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentCommunity } from '../../common/decorators/current-community.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import {
  RequireAnyCommunityPermission,
  RequireCommunityPermission,
} from '../../common/decorators/require-community-permission.decorator.js';
import { CommunityAdminGuard } from '../../common/guards/community-admin.guard.js';
import type { Paginated } from '../../common/utils/paginate.js';
import type { Community } from '../communities/entities/community.entity.js';
import type { User } from '../users/entities/user.entity.js';
import { CommunityPermission } from './community-permission.js';
import { ApplicationListQueryDto } from './dto/application-list-query.dto.js';
import { MemberListQueryDto } from './dto/member-list-query.dto.js';
import {
  type ApplicationResponse,
  type MemberListResponse,
  toApplicationResponse,
  toMemberResponse,
} from './dto/membership-responses.dto.js';
import { MembershipsService } from './memberships.service.js';

/**
 * Yönetim panelinde başvurular ve üyeler (plan 7.5). Başvuru uçları MEMBERS izni ister:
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

  /** Karar bir kez verilir; yanıt, kararın işlendiği başvurudur. */
  @Post('applications/:id/approve')
  @HttpCode(HttpStatus.OK)
  async approve(
    @CurrentCommunity() community: Community,
    @CurrentUser() user: User,
    @Param('id') id: string,
  ): Promise<ApplicationResponse> {
    return toApplicationResponse(
      await this.memberships.decide(community.id, id, user.id, true),
    );
  }

  @Post('applications/:id/reject')
  @HttpCode(HttpStatus.OK)
  async reject(
    @CurrentCommunity() community: Community,
    @CurrentUser() user: User,
    @Param('id') id: string,
  ): Promise<ApplicationResponse> {
    return toApplicationResponse(
      await this.memberships.decide(community.id, id, user.id, false),
    );
  }

  /** ADMINS izni de yeter: "Yönetici ekle" ekranı üyeyi bu listeden seçer (plan 3.4). */
  @Get('members')
  @RequireAnyCommunityPermission(
    CommunityPermission.Members,
    CommunityPermission.Admins,
  )
  async members(
    @CurrentCommunity() community: Community,
    @Query() query: MemberListQueryDto,
  ): Promise<MemberListResponse> {
    const [page, counts] = await Promise.all([
      this.memberships.findMembers(community.id, query),
      this.memberships.countMembersByKind(community.id),
    ]);
    return { ...page, items: page.items.map(toMemberResponse), counts };
  }
}
