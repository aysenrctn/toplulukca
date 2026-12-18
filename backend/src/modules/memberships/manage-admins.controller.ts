import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentCommunity } from '../../common/decorators/current-community.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import {
  AnyCommunityAdmin,
  RequireCommunityPermission,
} from '../../common/decorators/require-community-permission.decorator.js';
import { CommunityAdminGuard } from '../../common/guards/community-admin.guard.js';
import type { Community } from '../communities/entities/community.entity.js';
import type { User } from '../users/entities/user.entity.js';
import { parsePermission } from './admin-roster.js';
import { CommunityAdminsService } from './community-admins.service.js';
import { CommunityPermission } from './community-permission.js';
import { AdminPermissionsDto } from './dto/admin-permissions.dto.js';
import {
  type CommunityAdminListResponse,
  toCommunityAdminListResponse,
} from './dto/community-admin-responses.dto.js';

/**
 * Yönetim panelinde yöneticiler (plan 3.4, 7.5). Yönetici yapmak ve izin vermek `ADMINS`
 * ister. Liste, izin geri alma ve yöneticiliği bırakma her yöneticiye açıktır: kişi kendi
 * iznini bırakabilir, verdiği izni geri alabilir; kimin neyi geri alabileceğine servis bakar.
 *
 * Yönetici yapma ve izin verme güncel yönetici listesini döner. Silme uçları `204` döner:
 * kişi kendi son iznini bırakınca yöneticiliği de biter, listeyi artık göremez.
 */
@Controller('manage/:communitySlug')
@UseGuards(CommunityAdminGuard)
@RequireCommunityPermission(CommunityPermission.Admins)
export class ManageAdminsController {
  constructor(private readonly admins: CommunityAdminsService) {}

  @Get('admins')
  @AnyCommunityAdmin()
  list(
    @CurrentCommunity() community: Community,
    @CurrentUser() user: User,
  ): Promise<CommunityAdminListResponse> {
    return this.currentList(community, user);
  }

  @Post('members/:id/admin')
  @HttpCode(HttpStatus.OK)
  async promote(
    @CurrentCommunity() community: Community,
    @CurrentUser() user: User,
    @Param('id') membershipId: string,
    @Body() dto: AdminPermissionsDto,
  ): Promise<CommunityAdminListResponse> {
    await this.admins.promote(
      community.id,
      user.id,
      membershipId,
      dto.permissions,
    );
    return this.currentList(community, user);
  }

  @Post('admins/:id/permissions')
  @HttpCode(HttpStatus.OK)
  async grant(
    @CurrentCommunity() community: Community,
    @CurrentUser() user: User,
    @Param('id') membershipId: string,
    @Body() dto: AdminPermissionsDto,
  ): Promise<CommunityAdminListResponse> {
    await this.admins.grant(
      community.id,
      user.id,
      membershipId,
      dto.permissions,
    );
    return this.currentList(community, user);
  }

  @Delete('admins/:id/permissions/:permission')
  @AnyCommunityAdmin()
  @HttpCode(HttpStatus.NO_CONTENT)
  async revoke(
    @CurrentCommunity() community: Community,
    @CurrentUser() user: User,
    @Param('id') membershipId: string,
    @Param('permission') permission: string,
  ): Promise<void> {
    await this.admins.revoke(
      community.id,
      user.id,
      membershipId,
      parsePermission(permission),
    );
  }

  @Delete('admins/me')
  @AnyCommunityAdmin()
  @HttpCode(HttpStatus.NO_CONTENT)
  async stepDown(
    @CurrentCommunity() community: Community,
    @CurrentUser() user: User,
  ): Promise<void> {
    await this.admins.stepDown(community.id, user.id);
  }

  private async currentList(
    community: Community,
    user: User,
  ): Promise<CommunityAdminListResponse> {
    return toCommunityAdminListResponse(
      await this.admins.findAll(community.id),
      user.id,
    );
  }
}
