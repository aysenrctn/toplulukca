import { api } from "./api";
import { dayOf } from "./format";
import { loadAll, type Page } from "./pages";
import type { Announcement, ClubNews } from "./types";

/* Topluluk sayfasındaki duyurular (plan 7.6). Üyelere özel olanın başlığı da metni de üye olmayana gelmez. */

export type AnnouncementResponse = {
  id: string;
  title: string;
  content: string;
  visibility: "PUBLIC" | "MEMBERS_ONLY";
  publishedAt: string;
};

type AnnouncementPage = Page<AnnouncementResponse> & {
  /** Bu kişiden gizlenen duyuru sayısı; onaylı üyede 0 */
  membersOnlyCount: number;
};

export const toAnnouncement = (club: string, a: AnnouncementResponse): Announcement => ({
  id: a.id,
  club,
  title: a.title,
  body: a.content,
  date: dayOf(a.publishedAt),
  membersOnly: a.visibility === "MEMBERS_ONLY",
});

const pathOf = (slug: string) => `/communities/${encodeURIComponent(slug)}/announcements`;

export async function loadClubNews(slug: string, signal?: AbortSignal): Promise<ClubNews> {
  let hidden = 0;
  const items = await loadAll<AnnouncementResponse, AnnouncementPage>(pathOf(slug), (a) => a.id, signal, (first) => {
    hidden = first.membersOnlyCount;
  });
  return { items: items.map((a) => toAnnouncement(slug, a)), hidden };
}

const LATEST = 3;

/** Kişinin topluluklarından en yeni duyurular. `slugs` virgülle ayrılır; okunamayan topluluk ötekileri engellemez. */
export async function loadLatestNews(slugs: string, signal?: AbortSignal): Promise<Announcement[]> {
  const pages = await Promise.allSettled(
    slugs.split(",").map(async (slug) => {
      const { items } = await api<AnnouncementPage>(`${pathOf(slug)}?limit=${LATEST}`, { signal });
      return items.map((a) => ({ at: a.publishedAt, item: toAnnouncement(slug, a) }));
    }),
  );
  return pages
    .flatMap((p) => (p.status === "fulfilled" ? p.value : []))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, LATEST)
    .map((x) => x.item);
}
