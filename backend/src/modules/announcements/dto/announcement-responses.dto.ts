import type { Paginated } from '../../../common/utils/paginate.js';
import type {
  Announcement,
  AnnouncementStatus,
  AnnouncementVisibility,
} from '../entities/announcement.entity.js';

/**
 * Topluluk sayfasındaki duyuru (plan 7.6). Yazanın adı dönmez: yöneticilerin adı
 * herkese açık sayfada gösterilmez (karar #15).
 */
export interface AnnouncementResponse {
  id: string;
  title: string;
  content: string;
  visibility: AnnouncementVisibility;
  publishedAt: Date;
}

export interface AnnouncementListResponse extends Paginated<AnnouncementResponse> {
  /**
   * Bu kişiden gizlenen, üyelere özel duyuru sayısı; onaylı üyede 0. Başlık ve metin
   * hiçbir biçimde dönmez, `meta.total` da bunları saymaz.
   */
  membersOnlyCount: number;
}

/** Yönetim paneli: yayından kaldırılanlar dahil. */
export interface ManagedAnnouncementResponse extends AnnouncementResponse {
  status: AnnouncementStatus;
  createdAt: Date;
  updatedAt: Date;
}

export const toAnnouncementResponse = (
  announcement: Announcement,
): AnnouncementResponse => ({
  id: announcement.id,
  title: announcement.title,
  content: announcement.content,
  visibility: announcement.visibility,
  publishedAt: announcement.publishedAt,
});

export const toManagedAnnouncementResponse = (
  announcement: Announcement,
): ManagedAnnouncementResponse => ({
  ...toAnnouncementResponse(announcement),
  status: announcement.status,
  createdAt: announcement.createdAt,
  updatedAt: announcement.updatedAt,
});
