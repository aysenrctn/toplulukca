import { api } from "./api";
import { clubInitials } from "./communities";
import { dayOf } from "./format";
import type { Page } from "./pages";
import type { Notification } from "./types";

/* Site içi bildirimler (plan 7.9). Backend metin göndermez, cümle burada türe göre kurulur. */

export type NotificationResponse = {
  id: string;
  type: "MEMBERSHIP_APPROVED" | "MEMBERSHIP_REJECTED" | "EVENT_CANCELLED" | "EVENT_UPDATED" | "ADMIN_PERMISSIONS_CHANGED";
  createdAt: string;
  readAt: string | null;
  communityName: string;
  communitySlug: string;
  /** Yalnızca etkinlik bildirimlerinde dolu */
  eventTitle: string | null;
  eventSlug: string | null;
};

/* Ek uyumuyla uğraşmamak için ad cümlenin başında durur. İzin bildirimi kimin izni olduğunu taşımaz. */
function textOf(n: NotificationResponse): string {
  switch (n.type) {
    case "MEMBERSHIP_APPROVED":
      return `${n.communityName}: başvurun kabul edildi, artık üyesin.`;
    case "MEMBERSHIP_REJECTED":
      return `${n.communityName}: başvurun kabul edilmedi. İstersen yeniden başvurabilirsin.`;
    case "EVENT_CANCELLED":
      return `“${n.eventTitle}” iptal edildi.`;
    case "EVENT_UPDATED":
      return `“${n.eventTitle}” etkinliğinin tarihi, saati ya da yeri değişti.`;
    case "ADMIN_PERMISSIONS_CHANGED":
      return `${n.communityName}: yönetici izinlerinde değişiklik oldu.`;
    default:
      // Backend'e yeni bir tür eklenirse zil bozulmasın
      return `${n.communityName}: yeni bir gelişme var.`;
  }
}

export const toNotification = (n: NotificationResponse): Notification => ({
  id: n.id,
  text: textOf(n),
  club: { initials: clubInitials(n.communityName) },
  // İzin bildirimi yöneticiliği biten kişiye de gelir; topluluk sayfası ikisine de açıktır (e-postadaki bağlantı da odur).
  href: n.eventSlug ? `/e/${n.eventSlug}` : `/k/${n.communitySlug}`,
  date: dayOf(n.createdAt),
  read: n.readAt !== null,
});

const ROOT = "/me/notifications";
export const NOTIFICATIONS_LIMIT = 10;
export const NOTIFICATIONS_PATH = `${ROOT}?limit=${NOTIFICATIONS_LIMIT}`;

export async function loadNotifications(path: string, signal?: AbortSignal) {
  const { items, meta } = await api<Page<NotificationResponse>>(path, { signal });
  return { items: items.map(toNotification), total: meta.total };
}

export const loadUnreadCount = async (_key: string, signal?: AbortSignal) =>
  (await api<{ count: number }>(`${ROOT}/unread-count`, { signal })).count;

export const markRead = (id: string) => api(`${ROOT}/${id}/read`, { method: "POST" });
export const markAllRead = () => api(`${ROOT}/read-all`, { method: "POST" });
