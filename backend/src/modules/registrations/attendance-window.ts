/** Etkinliklerin yerel saati (plan 5.6). */
const EVENT_TIME_ZONE = 'Europe/Istanbul';

/** `2026-12-22` biçiminde yerel gün; bu biçim metin olarak karşılaştırılabilir. */
const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: EVENT_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Yoklama etkinlik günü başında açılır ve sonradan kapanmaz (plan 7.8). Başlangıç saati
 * beklenmez: yoklama çoğu zaman kapıda, etkinlik başlamadan alınır.
 */
export function isAttendanceOpen(startsAt: Date, now: Date): boolean {
  return dayFormat.format(now) >= dayFormat.format(startsAt);
}
