// Tarih yardımcıları: saat dilimi kaymasın diye ISO tarihini elle ayırıyoruz.
const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const MONTHS_SHORT = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const DAYS = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const DAYS_SHORT = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];

function parts(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d, wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

export function formatDate(iso: string) {
  const p = parts(iso);
  return {
    day: p.d,
    month: MONTHS[p.m - 1],
    monthShort: MONTHS_SHORT[p.m - 1],
    weekday: DAYS[p.wd],
    weekdayShort: DAYS_SHORT[p.wd],
    long: `${p.d} ${MONTHS[p.m - 1]} ${DAYS[p.wd]}`,
  };
}

/** Backend'in verdiği anın (ISO, UTC) Türkiye'deki günü: YYYY-MM-DD */
export const dayOf = (at: string | Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(at),
  );

/** Aynı anın Türkiye'deki saati: SS:DD */
export const timeOf = (at: string | Date) =>
  new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" }).format(new Date(at));

export function weekOf(iso: string) {
  const p = parts(iso);
  const monday = new Date(Date.UTC(p.y, p.m - 1, p.d - ((p.wd + 6) % 7)));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setUTCDate(monday.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });
}

export function addDays(iso: string, n: number) {
  const p = parts(iso);
  return new Date(Date.UTC(p.y, p.m - 1, p.d + n)).toISOString().slice(0, 10);
}

export const daysBetween = (fromIso: string, toIso: string) => (Date.parse(toIso) - Date.parse(fromIso)) / 86_400_000;

/** Günün Türkiye'de başladığı an, backend'in beklediği biçimde (ISO, UTC). Türkiye sabit UTC+3. */
export const dayStart = (iso: string) => new Date(`${iso}T00:00:00+03:00`).toISOString();

/* "7-13 Aralık" ya da ay değişiyorsa "30 Kasım-6 Aralık" */
export function formatRange(fromIso: string, toIso: string) {
  const a = formatDate(fromIso);
  const b = formatDate(toIso);
  return a.month === b.month ? `${a.day}-${b.day} ${b.month}` : `${a.day} ${a.month}-${b.day} ${b.month}`;
}

/* 10 Aralık 2026 */
export function fullDate(iso: string): string {
  const { day, month } = formatDate(iso);
  return `${day} ${month} ${iso.slice(0, 4)}`;
}

/* "Bugün" ya da "3 Aralık tarihinde"; ek uyumuyla uğraşmamak için "tarihinde" denir. */
export function sentOn(iso: string, today: string) {
  if (iso === today) return "Bugün";
  const d = formatDate(iso);
  return `${d.day} ${d.month} tarihinde`;
}
