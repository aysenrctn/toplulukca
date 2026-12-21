import {
  buildIcs,
  escapeIcsText,
  foldIcsLine,
  formatIcsDate,
  icsSequence,
  type IcsEvent,
} from './ics.js';

describe('iCalendar yardımcısı', () => {
  const event: IcsEvent = {
    uid: '4b0c2a1e-0000-4000-8000-000000000001@toplulukca',
    stamp: new Date('2026-12-10T09:00:00.000Z'),
    sequence: 1796893200,
    startsAt: new Date('2026-12-20T15:00:00.000Z'),
    endsAt: new Date('2026-12-20T17:30:00.000Z'),
    summary: 'Açık Kaynak Günü; katkı, kod',
    description: 'Birinci satır\nİkinci satır',
    location: 'Çarşı Mah. Kültür Merkezi',
    url: 'http://localhost:3001/e/acik-kaynak-gunu-ab12',
    cancelled: false,
  };

  it('tarihi UTC ve saniyesiz-milisaniyesiz yazar', () => {
    expect(formatIcsDate(new Date('2026-12-20T15:00:00.123Z'))).toBe(
      '20261220T150000Z',
    );
  });

  it('virgül, noktalı virgül, ters bölü ve satır sonunu kaçışlar', () => {
    expect(escapeIcsText('a,b;c\\d\r\ne\nf')).toBe('a\\,b\\;c\\\\d\\ne\\nf');
  });

  it('uzun satırı 75 baytta katlar ve Türkçe karakteri bölmez', () => {
    const line = `DESCRIPTION:${'ğ'.repeat(80)}`;
    const folded = foldIcsLine(line);
    const parts = folded.split('\r\n');

    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) {
      expect(Buffer.byteLength(part, 'utf8')).toBeLessThanOrEqual(75);
    }
    expect(parts.slice(1).every((part) => part.startsWith(' '))).toBe(true);
    expect(parts.map((part, i) => (i ? part.slice(1) : part)).join('')).toBe(
      line,
    );
  });

  it('tek VEVENT içeren, CRLF ile biten dosya üretir', () => {
    const ics = buildIcs(event);

    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics.split('\r\n').filter((l) => l === 'BEGIN:VEVENT')).toHaveLength(
      1,
    );
    expect(ics).toContain('DTSTART:20261220T150000Z\r\n');
    expect(ics).toContain('DTEND:20261220T173000Z\r\n');
    expect(ics).toContain('SUMMARY:Açık Kaynak Günü\\; katkı\\, kod\r\n');
    expect(ics).toContain('DESCRIPTION:Birinci satır\\nİkinci satır\r\n');
    expect(ics).toContain('LOCATION:Çarşı Mah. Kültür Merkezi\r\n');
    expect(ics).toContain('STATUS:CONFIRMED\r\n');
    expect(ics).toContain('SEQUENCE:1796893200\r\n');
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  });

  it('yer yoksa LOCATION satırı yazmaz; iptalde STATUS:CANCELLED', () => {
    const ics = buildIcs({ ...event, location: null, cancelled: true });

    expect(ics).not.toContain('LOCATION');
    expect(ics).toContain('STATUS:CANCELLED\r\n');
  });

  it('SEQUENCE son güncellenme anından türer ve her değişiklikte artar', () => {
    const first = icsSequence(new Date('2026-12-10T09:00:00.900Z'));
    const later = icsSequence(new Date('2026-12-10T09:00:01.000Z'));

    expect(Number.isInteger(first)).toBe(true);
    expect(later).toBeGreaterThan(first);
    // RFC 5545 INTEGER: 32 bitlik işaretli tamsayıya sığmalı.
    expect(first).toBeLessThanOrEqual(2 ** 31 - 1);
  });
});
