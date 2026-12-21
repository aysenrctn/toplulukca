/**
 * Tek etkinlikli iCalendar dosyası (RFC 5545, plan 7.7). Ek paket yerine küçük bir
 * yardımcı: yalnızca tek bir VEVENT yazıyoruz.
 *
 * - Metin alanlarında `\`, `;`, `,` ve satır sonu kaçışlanır.
 * - Satırlar CRLF ile biter; 75 baytı aşan satır, UTF-8 karakteri bölmeden katlanır.
 * - Zamanlar UTC (`Z`) yazılır.
 */
export interface IcsEvent {
  uid: string;
  stamp: Date;
  /** Her değişiklikte artan sıra numarası; takvim uygulaması eski kopyanın üstüne yazar. */
  sequence: number;
  startsAt: Date;
  endsAt: Date;
  summary: string;
  description: string;
  /** Boş ise LOCATION satırı yazılmaz. */
  location: string | null;
  url: string;
  cancelled: boolean;
}

const MAX_LINE_BYTES = 75;

/**
 * `SEQUENCE` değeri: etkinliğin son güncellenme anı, saniye cinsinden. Ayrı bir sayaç
 * tutmadan her değişiklikte büyür; RFC 5545 yalnızca artmasını ister.
 */
export function icsSequence(updatedAt: Date): number {
  return Math.floor(updatedAt.getTime() / 1000);
}

/** `20261214T180000Z` */
export function formatIcsDate(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
}

export function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

/** Uzun satırı 75 baytlık parçalara böler; devam satırları tek boşlukla başlar. */
export function foldIcsLine(line: string): string {
  const parts: string[] = [];
  let current = '';
  let currentBytes = 0;
  for (const char of line) {
    const bytes = Buffer.byteLength(char, 'utf8');
    // Devam satırının başındaki boşluk da sınıra dahildir.
    const limit = parts.length === 0 ? MAX_LINE_BYTES : MAX_LINE_BYTES - 1;
    if (currentBytes + bytes > limit) {
      parts.push(current);
      current = '';
      currentBytes = 0;
    }
    current += char;
    currentBytes += bytes;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

export function buildIcs(event: IcsEvent): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Toplulukça//Etkinlik//TR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${event.uid}`,
    `DTSTAMP:${formatIcsDate(event.stamp)}`,
    `SEQUENCE:${event.sequence}`,
    `DTSTART:${formatIcsDate(event.startsAt)}`,
    `DTEND:${formatIcsDate(event.endsAt)}`,
    `SUMMARY:${escapeIcsText(event.summary)}`,
    `DESCRIPTION:${escapeIcsText(event.description)}`,
    ...(event.location ? [`LOCATION:${escapeIcsText(event.location)}`] : []),
    `URL:${event.url}`,
    `STATUS:${event.cancelled ? 'CANCELLED' : 'CONFIRMED'}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(foldIcsLine).join('\r\n') + '\r\n';
}
