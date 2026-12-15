import { Module } from '@nestjs/common';
import { MailModule } from '../mail/mail.module.js';
import { MeNotificationsController } from './me-notifications.controller.js';
import { NotificationEmailWorker } from './notification-email.worker.js';
import { NotificationsService } from './notifications.service.js';

/**
 * Platform içi bildirimler ve bildirim e-postaları (plan 7.9, US-10).
 *
 * `NotificationsService` dışa açılır: üyelik kararı, etkinlik iptali ve güncellemesi,
 * yönetici izinleri bildirimi kendi transaction'larında buradan yazar (plan 8.1).
 * Kullanmak için modüle `imports: [NotificationsModule]` eklenir.
 */
@Module({
  imports: [MailModule],
  controllers: [MeNotificationsController],
  providers: [NotificationsService, NotificationEmailWorker],
  exports: [NotificationsService],
})
export class NotificationsModule {}
