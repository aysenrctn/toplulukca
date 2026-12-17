import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Community } from '../communities/entities/community.entity.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { ApplicationsController } from './applications.controller.js';
import { CommunityAdminsService } from './community-admins.service.js';
import { Membership } from './entities/membership.entity.js';
import { ManageAdminsController } from './manage-admins.controller.js';
import { ManageMembersController } from './manage-members.controller.js';
import { MeMembershipsController } from './me-memberships.controller.js';
import { MembershipsService } from './memberships.service.js';

/**
 * Başvuru ve üyelik (plan 7.5). `MembershipsService` dışa açılır: etkinlik kaydı ve
 * üyelere özel duyurular üyelik durumunu buradan sorar (plan 8.2).
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Membership, Community]),
    NotificationsModule,
  ],
  controllers: [
    ApplicationsController,
    MeMembershipsController,
    ManageMembersController,
    ManageAdminsController,
  ],
  providers: [MembershipsService, CommunityAdminsService],
  exports: [MembershipsService],
})
export class MembershipsModule {}
