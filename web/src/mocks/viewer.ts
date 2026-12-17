/*
  ÖRNEK VERİDİR. Yalnızca sunucu bileşenlerinden import edilir.
  Backend'in yapacağı süzmeyi taklit eder: üyelere özel duyurunun gövdesi ve
  üyelere özel etkinliğin yeri yalnızca o topluluğun üyesine gönderilir.
  Örnek oturumdaki kişinin üyelikleri clubs[].membership alanındadır.
  API bağlanınca bu dosya kalkar; süzmeyi NestJS yapar.
*/

import "server-only";
import type { Announcement, Event } from "@/lib/types";
import { getClub } from "./data";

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

export const eventsForViewer = (list: Event[]) => list.map(eventForViewer);
export const announcementsForViewer = (list: Announcement[]) => list.map(announcementForViewer);
