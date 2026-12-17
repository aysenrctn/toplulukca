import type { NotificationType } from '../entities/notification.entity.js';

/**
 * `GET /me/notifications` öğesi (plan 7.9). Metin yoktur: arayüz `type`'a göre cümleyi
 * kurar ("Kodlama Kulübü başvurunu kabul etti"); ad ve başlık ilişkili kayıtlardan gelir.
 */
export interface NotificationResponse {
  id: string;
  type: NotificationType;
  createdAt: string;
  /** Okunmamışsa `null`. */
  readAt: string | null;
  communityName: string;
  communitySlug: string;
  /** Yalnızca etkinlik bildirimlerinde dolu. */
  eventTitle: string | null;
  eventSlug: string | null;
}

/** `GET /me/notifications/unread-count`. */
export interface UnreadCountResponse {
  count: number;
}
