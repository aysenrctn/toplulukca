import { Module } from '@nestjs/common';
import { MembershipsModule } from '../memberships/memberships.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import {
  CommunityEventsController,
  EventsController,
} from './events.controller.js';
import { EventsService } from './events.service.js';
import { ManageEventsController } from './manage-events.controller.js';
import { ManageEventsService } from './manage-events.service.js';

/** Etkinlikler (plan 7.7): keşif, ajanda, etkinlik sayfası, takvim dosyası ve yönetim. */
@Module({
  imports: [MembershipsModule, NotificationsModule],
  controllers: [
    EventsController,
    CommunityEventsController,
    ManageEventsController,
  ],
  providers: [EventsService, ManageEventsService],
  // Kayıt yanıtı etkinlik sayfasının kendisidir (plan 7.8).
  exports: [EventsService],
})
export class EventsModule {}
