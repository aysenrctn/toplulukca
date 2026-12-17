import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { PlatformAdminGuard } from '../../common/guards/platform-admin.guard.js';
import type { User } from '../users/entities/user.entity.js';
import { CreatePlatformCommunityDto } from './dto/create-platform-community.dto.js';
import { PlatformCommunityListQueryDto } from './dto/platform-community-list-query.dto.js';
import type {
  PlatformCommunityListResponse,
  PlatformCommunityResponse,
} from './dto/platform-community-responses.dto.js';
import { UpdatePlatformCommunityDto } from './dto/update-platform-community.dto.js';
import { PlatformCommunitiesService } from './platform-communities.service.js';

/** Platform yöneticisinin paneli: topluluklar (plan 7.10). */
@Controller('platform/communities')
@UseGuards(PlatformAdminGuard)
export class PlatformCommunitiesController {
  constructor(private readonly communities: PlatformCommunitiesService) {}

  @Get()
  list(
    @Query() query: PlatformCommunityListQueryDto,
  ): Promise<PlatformCommunityListResponse> {
    return this.communities.findPage(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string): Promise<PlatformCommunityResponse> {
    return this.communities.findOne(id);
  }

  /** Topluluk ve ilk yöneticisi birlikte oluşur; topluluk hemen aktiftir. */
  @Post()
  create(
    @Body() dto: CreatePlatformCommunityDto,
    @CurrentUser() user: User,
  ): Promise<PlatformCommunityResponse> {
    return this.communities.create(dto, user.id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePlatformCommunityDto,
  ): Promise<PlatformCommunityResponse> {
    return this.communities.update(id, dto);
  }
}
