import { eventUrl } from "@/config/site";
import type { Event } from "./types";

/*
  Tek etkinlik için .ics dosyası. API gelince backend'in /events/:slug/calendar.ics ucu kullanılacak;
  o zamana kadar tarayıcıda üretiyoruz. Türkiye sabit UTC+3 (2016'dan beri yaz saati yok).
*/
function toUtcStamp(date: string, time: string) {
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = time.split(":").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d, h - 3, min));
  return utc.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function escapeText(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/* RFC 5545: 75 bayttan uzun satırlar katlanır, devam satırı bir boşlukla başlar. Türkçe harfler 2 bayt. */
function fold(line: string) {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    const limit = out.length === 0 ? 75 : 74;
    if (enc.encode(cur + ch).length > limit) {
      out.push(cur);
      cur = ch;
    } else cur += ch;
  }
  out.push(cur);
  return out.join("\r\n ");
}

/*
  Plan 7.7: dosya herkese açık sayılır; üyelere özel etkinlikte LOCATION satırı hiç yazılmaz
  (indiren üye olsa da). UID etkinlik kimliğinden üretilir, slug değişse de takvimdeki kayıt aynı kalır.
*/
export function buildIcs(event: Event, clubName: string) {
  const pageUrl = eventUrl(event.slug);
  const place = event.membersOnly ? undefined : event.place;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Toplulukca//TR",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${event.id}@toplulukca`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")}`,
    `DTSTART:${toUtcStamp(event.date, event.start)}`,
    `DTEND:${toUtcStamp(event.date, event.end)}`,
    `SUMMARY:${escapeText(event.title)}`,
    `DESCRIPTION:${escapeText(`${clubName}\n${event.description.join("\n")}\n${pageUrl}`)}`,
    ...(place ? [`LOCATION:${escapeText(place)}`] : []),
    `URL:${pageUrl}`,
    ...(event.cancelled ? ["STATUS:CANCELLED"] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function downloadIcs(event: Event, clubName: string) {
  const blob = new Blob([buildIcs(event, clubName)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${event.slug}.ics`;
  a.click();
  // Bazı tarayıcılar indirmeyi başlatmadan önce adresi bırakınca indirme kesilir; biraz bekle.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
