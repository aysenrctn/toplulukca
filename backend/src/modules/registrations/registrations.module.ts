import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module.js';
import { MembershipsModule } from '../memberships/memberships.module.js';
import { ManageRegistrationsController } from './manage-registrations.controller.js';
import { ManageRegistrationsService } from './manage-registrations.service.js';
import {
  MeRegistrationsController,
  RegistrationsController,
} from './registrations.controller.js';
import { RegistrationsService } from './registrations.service.js';

/** Etkinlik kaydı ve katılım (plan 7.8). */
@Module({
  imports: [EventsModule, MembershipsModule],
  controllers: [
    RegistrationsController,
    MeRegistrationsController,
    ManageRegistrationsController,
  ],
  providers: [RegistrationsService, ManageRegistrationsService],
})
export class RegistrationsModule {}
