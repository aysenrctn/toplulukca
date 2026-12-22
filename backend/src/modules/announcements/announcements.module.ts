import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Community } from '../communities/entities/community.entity.js';
import { MembershipsModule } from '../memberships/memberships.module.js';
import { AnnouncementsService } from './announcements.service.js';
import { CommunityAnnouncementsController } from './community-announcements.controller.js';
import { Announcement } from './entities/announcement.entity.js';
import { ManageAnnouncementsController } from './manage-announcements.controller.js';

/** Duyurular (plan 7.6): topluluk sayfasındaki liste ve yönetim. */
@Module({
  imports: [
    TypeOrmModule.forFeature([Announcement, Community]),
    MembershipsModule,
  ],
  controllers: [
    CommunityAnnouncementsController,
    ManageAnnouncementsController,
  ],
  providers: [AnnouncementsService],
})
export class AnnouncementsModule {}
