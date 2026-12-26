/*
  ÖRNEK VERİDİR. Yalnızca sunucu bileşenlerinden import edilir.
  Backend'in yapacağı süzmeyi taklit eder: üyelere özel duyurunun gövdesi ve
  üyelere özel etkinliğin yeri yalnızca o topluluğun üyesine gönderilir.
  Örnek oturumdaki kişinin üyelikleri clubs[].membership alanındadır.
  API bağlanınca bu dosya kalkar; süzmeyi NestJS yapar.
*/

import "server-only";
import { PREVIEW } from "@/config/preview";
import { eventPhase } from "@/lib/events";
import type { Announcement, Club, Event, ListedEvent } from "@/lib/types";
import { TODAY, announcements, clubs, events, getClub } from "./data";

function isMemberOf(slug: string) {
  const m = getClub(slug)?.membership;
  return m === "member" || m === "admin";
}

export function eventForViewer(e: Event): Event {
  if (!e.membersOnly || isMemberOf(e.club)) return e;
  return { ...e, place: undefined };
}

export function announcementForViewer(a: Announcement): Announcement {
  if (!a.membersOnly || isMemberOf(a.club)) return a;
  return { ...a, body: undefined };
}

/** Liste yanıtının örneği, tarih sırasıyla */
export const listedForViewer = (list: Event[]): ListedEvent[] =>
  eventsForViewer(list)
    .map(({ slug, title, date, start, end, place, left, membersOnly, registration, ...e }) => {
      const { name, short, initials, tint } = getClub(e.club)!;
      const phase = eventPhase({ date, cancelled: e.cancelled, registrationDeadline: e.registrationDeadline }, TODAY);
      return { slug, title, date, start, end, place, left, membersOnly, registration, phase, club: { slug: e.club, name, short, initials, tint } };
    })
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));

export const eventsForViewer = (list: Event[]) => list.map(eventForViewer);
export const announcementsForViewer = (list: Announcement[]) => list.map(announcementForViewer);

/** Ana sayfa, ajanda ve topluluk panosunun örnek verisi. Canlıda boştur: örnek kayıtlar tarayıcıya gitmez. */
export const sampleAgenda: { clubs: Club[]; events: ListedEvent[]; announcements: Announcement[] } = PREVIEW
  ? { clubs, events: listedForViewer(events), announcements: announcementsForViewer(announcements) }
  : { clubs: [], events: [], announcements: [] };
