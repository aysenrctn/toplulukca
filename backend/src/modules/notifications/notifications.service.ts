import { Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { DataSource, type EntityManager, IsNull } from 'typeorm';
import { notFound } from '../../common/errors/app.exception.js';
import {
  type PageQuery,
  type Paginated,
  paginate,
  skipTake,
} from '../../common/utils/paginate.js';
import type { NotificationResponse } from './dto/notification-responses.dto.js';
import {
  Notification,
  NotificationType,
} from './entities/notification.entity.js';

/**
 * Bildirim satırının e-posta durumu, satır yazılırken belirlenir (plan 7.9, 13.1 #11):
 * e-posta bildirimini kapatmış ya da adresini doğrulamamış kullanıcıya e-posta gitmez.
 * `u`, sorgudaki `users` tablosudur.
 */
const EMAIL_STATUS_FOR_USER = `(CASE
  WHEN u.email_notifications_enabled AND u.email_verified_at IS NOT NULL THEN 'PENDING'
  ELSE 'SKIPPED'
END)::"public"."notifications_email_status_enum"`;

const NOTIFICATION_TYPE = `"public"."notifications_type_enum"`;

interface NotificationRow {
  id: string;
  type: NotificationType;
  created_at: Date;
  read_at: Date | null;
  community_name: string;
  community_slug: string;
  event_title: string | null;
  event_slug: string | null;
}

/**
 * Platform içi bildirimler (plan 7.9, 8.1).
 *
 * `notify...` metotlarını başka modüller kendi transaction'larının içinde çağırır
 * (`tx`): bildirim, kararla birlikte ya hep ya hiç yazılır. Metotlar yalnızca satır
 * yazar; e-postayı `NotificationEmailWorker` sonra gönderir, böylece posta sunucusu
 * yavaş ya da kapalıyken çağıranın isteği beklemez ve hata vermez.
 *
 * Bildirim metni saklanmaz (plan 5.8); silinmiş hesaplara bildirim yazılmaz.
 */
@Injectable()
export class NotificationsService {
  constructor(private readonly dataSource: DataSource) {}

  /** Başvuru kabul ya da reddedildi: başvurana bir bildirim ve e-posta (US-05, US-10). */
  async notifyMembershipDecision(
    tx: EntityManager,
    input: { userId: string; communityId: string; approved: boolean },
  ): Promise<void> {
    const type = input.approved
      ? NotificationType.MembershipApproved
      : NotificationType.MembershipRejected;
    await tx.query(
      `INSERT INTO notifications (user_id, type, community_id, email_status)
       SELECT u.id, $2::${NOTIFICATION_TYPE}, $3, ${EMAIL_STATUS_FOR_USER}
       FROM users u
       WHERE u.id = $1 AND u.deleted_at IS NULL`,
      [input.userId, type, input.communityId],
    );
  }

  /** Etkinlik iptal edildi: aktif kaydı olan herkese (US-07, US-10). */
  notifyEventCancelled(
    tx: EntityManager,
    input: { eventId: string },
  ): Promise<void> {
    return this.notifyRegistered(
      tx,
      input.eventId,
      NotificationType.EventCancelled,
    );
  }

  /** Etkinliğin tarihi ya da yeri değişti: aktif kaydı olan herkese (US-07, US-10). */
  notifyEventUpdated(
    tx: EntityManager,
    input: { eventId: string },
  ): Promise<void> {
    return this.notifyRegistered(
      tx,
      input.eventId,
      NotificationType.EventUpdated,
    );
  }

  /**
   * Yönetici izinleri değişti (plan 3.4): `userId` (yönetici yapılan, izni değişen ya da
   * yöneticiliği bırakan kişi) ve topluluğun bütün yöneticileri bildirim alır. Değişikliği
   * yapan yönetici de listededir. Bildirim hangi iznin değiştiğini taşımaz.
   *
   * Yalnızca platform içidir, e-posta gitmez (`SKIPPED`): plan e-postayı dört türle
   * sınırlıyor (7.9). Çağıran, değişikliği yazdıktan sonra çağırır; böylece yeni
   * yönetici de "bütün yöneticiler" içinde sayılır.
   */
  async notifyAdminPermissionsChanged(
    tx: EntityManager,
    input: { communityId: string; userId: string },
  ): Promise<void> {
    await tx.query(
      `INSERT INTO notifications (user_id, type, community_id, email_status)
       SELECT u.id, $3::${NOTIFICATION_TYPE}, $1, 'SKIPPED'
       FROM users u
       WHERE u.deleted_at IS NULL
         AND (
           u.id = $2
           OR u.id IN (
             SELECT m.user_id FROM memberships m
             WHERE m.community_id = $1 AND m.status = 'APPROVED' AND m.role = 'ADMIN'
           )
         )`,
      [
        input.communityId,
        input.userId,
        NotificationType.AdminPermissionsChanged,
      ],
    );
  }

  /** `GET /me/notifications`: en yeni önce; ad ve başlık okuma anında tek sorguyla gelir. */
  async findMine(
    userId: string,
    query: PageQuery,
  ): Promise<Paginated<NotificationResponse>> {
    const { skip, take } = skipTake(query);
    const rows: NotificationRow[] = await this.dataSource.query(
      `SELECT n.id, n.type, n.created_at, n.read_at,
              c.name AS community_name, c.slug AS community_slug,
              e.title AS event_title, e.slug AS event_slug
       FROM notifications n
       JOIN communities c ON c.id = n.community_id
       LEFT JOIN events e ON e.id = n.event_id
       WHERE n.user_id = $1
       ORDER BY n.created_at DESC, n.id DESC
       LIMIT $2 OFFSET $3`,
      [userId, take, skip],
    );
    const total = await this.repository().countBy({ userId });

    return paginate(
      rows.map((row) => ({
        id: row.id,
        type: row.type,
        createdAt: row.created_at.toISOString(),
        readAt: row.read_at ? row.read_at.toISOString() : null,
        communityName: row.community_name,
        communitySlug: row.community_slug,
        eventTitle: row.event_title,
        eventSlug: row.event_slug,
      })),
      total,
      query,
    );
  }

  /** Zil ikonundaki sayı. */
  unreadCount(userId: string): Promise<number> {
    return this.repository().countBy({ userId, readAt: IsNull() });
  }

  /**
   * Kullanıcının kendi bildirimini okundu işaretler; zaten okunmuşsa tarihine dokunmaz.
   * Başkasının bildirimi ya da olmayan kimlik `404` döner (12.2 #10): bildirimin var
   * olduğu bile sızmaz.
   */
  async markRead(userId: string, notificationId: string): Promise<void> {
    if (!isUUID(notificationId)) throw notFound('Bildirim bulunamadı.');
    const result = await this.repository()
      .createQueryBuilder()
      .update()
      .set({ readAt: () => 'COALESCE(read_at, now())' })
      .where('id = :notificationId AND user_id = :userId', {
        notificationId,
        userId,
      })
      .execute();
    if (!result.affected) throw notFound('Bildirim bulunamadı.');
  }

  async markAllRead(userId: string): Promise<void> {
    await this.repository().update(
      { userId, readAt: IsNull() },
      { readAt: () => 'now()' },
    );
  }

  private async notifyRegistered(
    tx: EntityManager,
    eventId: string,
    type: NotificationType,
  ): Promise<void> {
    // Kayıtlı 100 kişi için 100 satır tek sorguda yazılır; e-postaları iş gruplar hâlinde gönderir.
    await tx.query(
      `INSERT INTO notifications (user_id, type, community_id, event_id, email_status)
       SELECT u.id, $2::${NOTIFICATION_TYPE}, e.community_id, e.id, ${EMAIL_STATUS_FOR_USER}
       FROM events e
       JOIN event_registrations r ON r.event_id = e.id AND r.status = 'REGISTERED'
       JOIN users u ON u.id = r.user_id AND u.deleted_at IS NULL
       WHERE e.id = $1`,
      [eventId, type],
    );
  }

  private repository() {
    return this.dataSource.getRepository(Notification);
  }
}
