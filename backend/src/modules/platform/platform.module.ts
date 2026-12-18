import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { PlatformAdminsController } from './platform-admins.controller.js';
import { PlatformAdminsService } from './platform-admins.service.js';
import { PlatformCommunitiesController } from './platform-communities.controller.js';
import { PlatformCommunitiesService } from './platform-communities.service.js';

/** Platform yönetimi (plan 7.10). Bütün uçları `PlatformAdminGuard` korur. */
@Module({
  imports: [NotificationsModule],
  controllers: [PlatformCommunitiesController, PlatformAdminsController],
  providers: [PlatformCommunitiesService, PlatformAdminsService],
})
export class PlatformModule {}
