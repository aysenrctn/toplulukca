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
import { RequireCommunityPermission } from '../../common/decorators/require-community-permission.decorator.js';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { CommunityAdminGuard } from '../../common/guards/community-admin.guard.js';
import type { Paginated } from '../../common/utils/paginate.js';
import type { Community } from '../communities/entities/community.entity.js';
import { CommunityPermission } from '../memberships/community-permission.js';
import type { ManagedEventResponse } from './dto/event-responses.dto.js';
import {
  CancelEventDto,
  CreateEventDto,
  UpdateEventDto,
} from './dto/event-write.dto.js';
import { ManageEventsService } from './manage-events.service.js';

/** Topluluğun etkinlik yönetimi (plan 7.7): `EVENTS` izni gerekir. */
@Controller('manage/:communitySlug/events')
@UseGuards(CommunityAdminGuard)
@RequireCommunityPermission(CommunityPermission.Events)
export class ManageEventsController {
  constructor(private readonly events: ManageEventsService) {}

  /** Taslaklar dahil. */
  @Get()
  findAll(
    @CurrentCommunity() community: Community,
    @Query() query: PaginationQueryDto,
  ): Promise<Paginated<ManagedEventResponse>> {
    return this.events.findPage(community.id, query);
  }

  /** Düzenleme formu için tek etkinlik. */
  @Get(':id')
  findOne(
    @CurrentCommunity() community: Community,
    @Param('id') id: string,
  ): Promise<ManagedEventResponse> {
    return this.events.findOne(community.id, id);
  }

  @Post()
  create(
    @CurrentCommunity() community: Community,
    @Body() dto: CreateEventDto,
  ): Promise<ManagedEventResponse> {
    return this.events.create(community.id, dto);
  }

  @Patch(':id')
  update(
    @CurrentCommunity() community: Community,
    @Param('id') id: string,
    @Body() dto: UpdateEventDto,
  ): Promise<ManagedEventResponse> {
    return this.events.update(community.id, id, dto);
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  publish(
    @CurrentCommunity() community: Community,
    @Param('id') id: string,
  ): Promise<ManagedEventResponse> {
    return this.events.publish(community.id, id);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(
    @CurrentCommunity() community: Community,
    @Param('id') id: string,
    @Body() dto: CancelEventDto,
  ): Promise<ManagedEventResponse> {
    return this.events.cancel(community.id, id, dto);
  }
}
