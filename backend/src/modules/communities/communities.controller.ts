import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard.js';
import { paginate } from '../../common/utils/paginate.js';
import { toViewerMembershipResponse } from '../memberships/dto/membership-responses.dto.js';
import { MembershipsService } from '../memberships/memberships.service.js';
import type { User } from '../users/entities/user.entity.js';
import { CommunitiesService } from './communities.service.js';
import { CommunityListQueryDto } from './dto/community-list-query.dto.js';
import {
  type CommunityListResponse,
  type CommunityResponse,
  toCommunityResponse,
} from './dto/community-responses.dto.js';

/** Herkese açık topluluk uçları (plan 7.4). */
@Controller('communities')
export class CommunitiesController {
  constructor(
    private readonly communities: CommunitiesService,
    private readonly memberships: MembershipsService,
  ) {}

  /**
   * Keşif listesi. Oturum varsa sayfadaki bütün toplulukların `viewer` durumu tek
   * toplu sorguyla eklenir (plan 14.3).
   */
  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  async findAll(
    @Query() query: CommunityListQueryDto,
    @CurrentUser() user: User | null,
  ): Promise<CommunityListResponse> {
    const page = await this.communities.findPage(query);
    const viewerStates = user
      ? await this.memberships.getViewerStates(
          user.id,
          page.items.map((item) => item.id),
        )
      : null;

    const { items, meta } = paginate(
      page.items.map(({ id, ...item }) => {
        const state = viewerStates?.get(id);
        return {
          ...item,
          viewer: state
            ? { membershipStatus: state.membershipStatus, role: state.role }
            : null,
        };
      }),
      page.total,
      query,
    );
    return { items, meta: { ...meta, categoryCounts: page.categoryCounts } };
  }

  /** Topluluk sayfası. Oturum varsa `viewer` bloğu kullanıcının durumunu taşır (plan 14.1). */
  @Get(':slug')
  @UseGuards(OptionalJwtAuthGuard)
  async findOne(
    @Param('slug') slug: string,
    @CurrentUser() user: User | null,
  ): Promise<CommunityResponse> {
    const community = await this.communities.findActiveBySlug(slug);
    const [memberCount, viewerState] = await Promise.all([
      this.communities.countMembers(community.id),
      user ? this.memberships.getViewerState(user.id, community.id) : null,
    ]);
    return toCommunityResponse(
      community,
      memberCount,
      viewerState ? toViewerMembershipResponse(viewerState) : null,
    );
  }
}
