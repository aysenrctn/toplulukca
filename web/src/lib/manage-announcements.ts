import type { AdminAnnouncement } from "./admin-types";
import type { AnnouncementResponse } from "./announcements";
import { api } from "./api";
import { dayOf } from "./format";
import { managePath } from "./manage";
import { loadAll } from "./pages";

/* Panelin duyuru uçları (plan 7.6). Taslak ve silme yoktur: yeni duyuru hemen yayımlanır, sonra yayından kaldırılabilir. */

export type ManagedAnnouncementResponse = AnnouncementResponse & { status: AdminAnnouncement["status"] };

/** Formun alanları */
export type AnnouncementDraft = Pick<AdminAnnouncement, "title" | "content" | "visibility">;

export const TITLE_MAX_LENGTH = 160;
export const CONTENT_MAX_LENGTH = 4000;

export const toAdminAnnouncement = (a: ManagedAnnouncementResponse): AdminAnnouncement => ({
  id: a.id,
  title: a.title,
  content: a.content,
  visibility: a.visibility,
  status: a.status,
  publishedAt: dayOf(a.publishedAt),
});

/** Baştaki ve sondaki boşluklar kaydedilmez */
export const announcementBody = (v: AnnouncementDraft): AnnouncementDraft => ({
  title: v.title.trim(),
  content: v.content.trim(),
  visibility: v.visibility,
});

/** Yalnızca değişen alanlar: aynı anda başka yöneticinin değiştirdiği alanın üstüne yazılmaz. */
export function announcementChanges(before: AnnouncementDraft, after: AnnouncementDraft): Partial<AnnouncementDraft> {
  const old = announcementBody(before);
  return Object.fromEntries(
    Object.entries(announcementBody(after)).filter(([k, v]) => v !== old[k as keyof AnnouncementDraft]),
  );
}

export function validateAnnouncement(v: AnnouncementDraft) {
  const errors: { title?: string; content?: string } = {};
  if (!v.title.trim()) errors.title = "Duyurunun başlığını yaz.";
  if (!v.content.trim()) errors.content = "Duyurunun metnini yaz.";
  return errors;
}

const announcementsPath = (slug: string) => `${managePath(slug)}/announcements`;
/** Tek duyurunun adresi; useLoad'un anahtarıdır */
export const announcementPath = (slug: string, id: string) => `${announcementsPath(slug)}/${encodeURIComponent(id)}`;

/** Yayından kaldırılanlar dahil, en yeni önce */
export const loadAnnouncements = async (slug: string, signal?: AbortSignal) =>
  (await loadAll<ManagedAnnouncementResponse>(announcementsPath(slug), (a) => a.id, signal)).map(toAdminAnnouncement);

export const loadAnnouncement = async (path: string, signal?: AbortSignal) =>
  toAdminAnnouncement(await api<ManagedAnnouncementResponse>(path, { signal }));

export const createAnnouncement = async (slug: string, v: AnnouncementDraft) =>
  toAdminAnnouncement(
    await api<ManagedAnnouncementResponse>(announcementsPath(slug), { method: "POST", body: announcementBody(v) }),
  );

export const saveAnnouncement = async (path: string, before: AnnouncementDraft, after: AnnouncementDraft) =>
  toAdminAnnouncement(
    await api<ManagedAnnouncementResponse>(path, { method: "PATCH", body: announcementChanges(before, after) }),
  );

/** Yeniden yayımlanan duyuru ilk tarihini korur */
export const setAnnouncementLive = async (path: string, live: boolean) =>
  toAdminAnnouncement(
    await api<ManagedAnnouncementResponse>(`${path}/${live ? "publish" : "unpublish"}`, { method: "POST" }),
  );
