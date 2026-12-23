import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentCommunity } from '../../common/decorators/current-community.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RequireCommunityPermission } from '../../common/decorators/require-community-permission.decorator.js';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { CommunityAdminGuard } from '../../common/guards/community-admin.guard.js';
import type { Community } from '../communities/entities/community.entity.js';
import { CommunityPermission } from '../memberships/community-permission.js';
import type { User } from '../users/entities/user.entity.js';
import { MarkAttendanceDto } from './dto/mark-attendance.dto.js';
import type {
  EventRegistrationListResponse,
  EventRegistrationResponse,
} from './dto/registration-responses.dto.js';
import { ManageRegistrationsService } from './manage-registrations.service.js';

/** Etkinliğin kayıt listesi ve yoklaması (plan 7.8, US-09): `EVENTS` izni gerekir. */
@Controller('manage/:communitySlug/events/:id/registrations')
@UseGuards(CommunityAdminGuard)
@RequireCommunityPermission(CommunityPermission.Events)
export class ManageRegistrationsController {
  constructor(private readonly registrations: ManageRegistrationsService) {}

  @Get()
  findAll(
    @CurrentCommunity() community: Community,
    @Param('id') eventId: string,
    @Query() query: PaginationQueryDto,
  ): Promise<EventRegistrationListResponse> {
    return this.registrations.findPage(community.id, eventId, query);
  }

  @Patch(':regId/attendance')
  markAttendance(
    @CurrentCommunity() community: Community,
    @CurrentUser() user: User,
    @Param('id') eventId: string,
    @Param('regId') registrationId: string,
    @Body() dto: MarkAttendanceDto,
  ): Promise<EventRegistrationResponse> {
    return this.registrations.markAttendance(
      community.id,
      eventId,
      registrationId,
      user.id,
      dto.attended,
    );
  }
}
