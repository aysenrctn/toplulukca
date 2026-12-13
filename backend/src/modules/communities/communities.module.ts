import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Event } from '../events/entities/event.entity.js';
import { Membership } from '../memberships/entities/membership.entity.js';
import { MembershipsModule } from '../memberships/memberships.module.js';
import { CommunitiesController } from './communities.controller.js';
import { CommunitiesService } from './communities.service.js';
import { Community } from './entities/community.entity.js';
import { ManageCommunityController } from './manage-community.controller.js';

/** Topluluk sayfası ve topluluğun kendi yönetimi (plan 7.4). */
@Module({
  imports: [
    TypeOrmModule.forFeature([Community, Membership, Event]),
    MembershipsModule,
  ],
  controllers: [CommunitiesController, ManageCommunityController],
  providers: [CommunitiesService],
})
export class CommunitiesModule {}
