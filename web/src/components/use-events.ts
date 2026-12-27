"use client";

import { useSyncExternalStore } from "react";
import { useSession } from "./session";
import { PREVIEW } from "@/config/preview";
import { loadLatestNews } from "@/lib/announcements";
import { forVisitor, loadNextRegistration, loadUpcomingEvents, loadWeekEvents } from "@/lib/event-api";
import { dayOf } from "@/lib/format";
import type { Announcement, ListedEvent, MyRegistration } from "@/lib/types";
import { useLoad } from "@/lib/use-load";
import { TODAY } from "@/mocks/today";

export type Events = { list?: ListedEvent[]; error?: unknown; retry: () => void };

const never = () => () => {};

/** Türkiye'de bugün. Sayfalar statik üretildiği için gün yalnızca tarayıcıda bilinir; o ana kadar null. */
export const useToday = (): string | null =>
  useSyncExternalStore(
    never,
    () => (PREVIEW ? TODAY : dayOf(new Date())),
    () => (PREVIEW ? TODAY : null),
  );

/* Tasarım incelemesinde istek atılmaz: örnek liste gösterilir, ziyaretçi kişisel durumu görmez */
function useEvents(key: string | null, load: (key: string, signal?: AbortSignal) => Promise<ListedEvent[]>, sample: ListedEvent[]): Events {
  const { loggedIn } = useSession();
  const { data, error, retry } = useLoad(PREVIEW ? null : key, load);
  return PREVIEW ? { list: loggedIn ? sample : sample.map(forVisitor), retry } : { list: data, error, retry };
}

/** Haftanın bütün etkinlikleri, geçenler ve iptal edilenler dahil */
export const useWeekEvents = (week: string[] | null, sample: ListedEvent[]) =>
  useEvents(week && week[0], loadWeekEvents, sample.filter((e) => week?.includes(e.date)));

/** Başlamamış ve iptal edilmemiş bütün etkinlikler, en yakından */
export const useUpcomingEvents = (sample: ListedEvent[]) =>
  useEvents("upcoming", loadUpcomingEvents, sample.filter((e) => e.phase === "open" || e.phase === "closed"));

type NextRegistration = Pick<MyRegistration, "slug" | "title" | "date" | "start" | "place" | "online">;

/** Kişinin sıradaki kaydı. Yan sütundaki kısa hatırlatmadır: okunamazsa gösterilmez, tamamı Hesabım'da. */
export function useNextRegistration(sample: ListedEvent[]): NextRegistration | undefined {
  const { data } = useLoad(PREVIEW ? null : "next", loadNextRegistration);
  if (!PREVIEW) return data ?? undefined;
  return sample.find((e) => e.registration === "registered" && (e.phase === "open" || e.phase === "closed"));
}

/** Üye olunan toplulukların en yeni duyuruları. Bu da kısa hatırlatmadır: okunamazsa gösterilmez. */
export function useLatestNews(slugs: string[], sample: Announcement[]): Announcement[] {
  const { data } = useLoad(PREVIEW || !slugs.length ? null : slugs.join(","), loadLatestNews);
  return PREVIEW ? sample.filter((a) => slugs.includes(a.club)) : (data ?? []);
}
