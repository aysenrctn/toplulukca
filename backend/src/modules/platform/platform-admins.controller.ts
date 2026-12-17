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
import { PlatformAdminGuard } from '../../common/guards/platform-admin.guard.js';
import { parsePermission } from '../memberships/admin-roster.js';
import type { User } from '../users/entities/user.entity.js';
import { AddPlatformAdminDto } from './dto/add-platform-admin.dto.js';
import type { PlatformCommunityResponse } from './dto/platform-community-responses.dto.js';
import { PlatformAdminsService } from './platform-admins.service.js';
import { PlatformCommunitiesService } from './platform-communities.service.js';

/** Platform yöneticisinin paneli: bir topluluğun yöneticileri (plan 7.10). Yanıt, topluluğun son hâlidir. */
@Controller('platform/communities/:id/admins')
@UseGuards(PlatformAdminGuard)
export class PlatformAdminsController {
  constructor(
    private readonly admins: PlatformAdminsService,
    private readonly communities: PlatformCommunitiesService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async add(
    @Param('id') id: string,
    @Body() dto: AddPlatformAdminDto,
    @CurrentUser() user: User,
  ): Promise<PlatformCommunityResponse> {
    await this.admins.add(id, dto.email, user.id);
    return this.communities.findOne(id);
  }

  @Delete(':userId')
  @HttpCode(HttpStatus.OK)
  async remove(
    @Param('id') id: string,
    @Param('userId') userId: string,
  ): Promise<PlatformCommunityResponse> {
    await this.admins.remove(id, userId);
    return this.communities.findOne(id);
  }

  @Delete(':userId/permissions/:permission')
  @HttpCode(HttpStatus.OK)
  async revokePermission(
    @Param('id') id: string,
    @Param('userId') userId: string,
    @Param('permission') permission: string,
  ): Promise<PlatformCommunityResponse> {
    await this.admins.revokePermission(id, userId, parsePermission(permission));
    return this.communities.findOne(id);
  }
}
