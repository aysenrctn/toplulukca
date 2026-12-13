import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Community } from '../communities/entities/community.entity.js';
import { ApplicationsController } from './applications.controller.js';
import { Membership } from './entities/membership.entity.js';
import { ManageMembersController } from './manage-members.controller.js';
import { MeMembershipsController } from './me-memberships.controller.js';
import { MembershipsService } from './memberships.service.js';

/**
 * Başvuru ve üyelik (plan 7.5). `MembershipsService` dışa açılır: etkinlik kaydı ve
 * üyelere özel duyurular üyelik durumunu buradan sorar (plan 8.2).
 */
@Module({
  imports: [TypeOrmModule.forFeature([Membership, Community])],
  controllers: [
    ApplicationsController,
    MeMembershipsController,
    ManageMembersController,
  ],
  providers: [MembershipsService],
  exports: [MembershipsService],
})
export class MembershipsModule {}
