import { daysBetween, formatDate } from "./format";
import type { Event, EventPhase } from "./types";

/*
  Etkinliğin kendi durumu, kişiden bağımsız. Sıra backend'deki blockedReason sırasıdır (plan 14.1):
  EVENT_CANCELLED, EVENT_PAST, REGISTRATION_CLOSED.
  Örnek veride "şimdi" yalnızca bir gündür. Etkinlik sayfası bunu kullanmaz: durum yanıttaki blockedReason'dan okunur (event-api.ts).
*/
export function eventPhase(e: Pick<Event, "cancelled" | "date" | "registrationDeadline">, today: string): Exclude<EventPhase, "ongoing"> {
  if (e.cancelled) return "cancelled";
  if (e.date < today) return "past";
  if (e.registrationDeadline && e.registrationDeadline < today) return "closed";
  return "open";
}

/* Kayıt iptalinin sonucu: kayıtlar kapandıysa kontenjan boş olsa da geri dönülemez. */
export function cancelWarning(closed: boolean): string {
  return closed
    ? "Kayıtlar kapandı; iptal edersen yeniden kayıt olamazsın."
    : "Yerin başka birine açılır. Kontenjan dolarsa yeniden kayıt olamazsın.";
}

/* Hesabım: yaklaşanlar en yakından, geçmişler en yeniden başlar. İptal edilen etkinlik de tarihine göre yerinde kalır (US-08). */
export function splitByDate<T extends Pick<Event, "date" | "start">>(events: T[], today: string) {
  const sorted = [...events].sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
  return {
    upcoming: sorted.filter((e) => e.date >= today),
    past: sorted.filter((e) => e.date < today).reverse(),
  };
}

/* "15:30-17:30"; başka gün bitiyorsa "22:00-11 Aralık 02:00" */
export function timeRange({ start, end, endDate }: Pick<Event, "start" | "end" | "endDate">): string {
  if (!endDate) return `${start}-${end}`;
  const { day, month } = formatDate(endDate);
  return `${start}-${day} ${month} ${end}`;
}

/* "2 sa 30 dk" */
export function duration({ date, start, end, endDate }: Pick<Event, "date" | "start" | "end" | "endDate">): string {
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const total = minutes(end) - minutes(start) + (endDate ? daysBetween(date, endDate) * 24 * 60 : 0);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return [h && `${h} sa`, m && `${m} dk`].filter(Boolean).join(" ");
}

export const placeText = ({ online, place }: Pick<Event, "online" | "place">): string =>
  online ? "Çevrim içi" : (place ?? "Konum üyelere açık");
