import type { Event } from "./types";

/*
  Etkinliğin kendi durumu, kişiden bağımsız. Sıra backend'deki blockedReason sırasıdır (plan 14.1):
  EVENT_CANCELLED, EVENT_PAST, REGISTRATION_CLOSED.
  Örnek veride "şimdi" yalnızca bir gündür; API gelince saat de hesaba katılacak (blockedReason yanıttan okunur).
*/
export type EventPhase = "cancelled" | "past" | "closed" | "open";

export function eventPhase(e: Pick<Event, "cancelled" | "date" | "registrationDeadline">, today: string): EventPhase {
  if (e.cancelled) return "cancelled";
  if (e.date < today) return "past";
  if (e.registrationDeadline && e.registrationDeadline < today) return "closed";
  return "open";
}

/* Kayıt iptalinin sonucu: son kayıt günü geçtiyse kontenjan boş olsa da geri dönülemez. */
export function cancelWarning(e: Parameters<typeof eventPhase>[0], today: string): string {
  return eventPhase(e, today) === "closed"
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
