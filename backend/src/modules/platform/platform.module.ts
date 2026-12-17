import { Module } from '@nestjs/common';
import { PlatformCommunitiesController } from './platform-communities.controller.js';
import { PlatformCommunitiesService } from './platform-communities.service.js';

/** Platform yönetimi (plan 7.10). Bütün uçları `PlatformAdminGuard` korur. */
@Module({
  controllers: [PlatformCommunitiesController],
  providers: [PlatformCommunitiesService],
})
export class PlatformModule {}
