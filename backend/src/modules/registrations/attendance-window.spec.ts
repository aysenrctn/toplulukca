import { isAttendanceOpen } from './attendance-window.js';

describe('isAttendanceOpen', () => {
  // 15 Ocak 2027, 19.00 (İstanbul)
  const startsAt = new Date('2027-01-15T16:00:00Z');

  it('etkinlik gününün başında açılır; gün İstanbul saatine göredir', () => {
    // İstanbul'da 14 Ocak 23.59.59
    expect(isAttendanceOpen(startsAt, new Date('2027-01-14T20:59:59Z'))).toBe(
      false,
    );
    // İstanbul'da 15 Ocak 00.00; UTC'de hâlâ 14 Ocak
    expect(isAttendanceOpen(startsAt, new Date('2027-01-14T21:00:00Z'))).toBe(
      true,
    );
  });

  it('gece yarısından hemen sonra başlayan etkinlikte de yerel gün geçerlidir', () => {
    // 15 Ocak 00.30 (İstanbul) = 14 Ocak 21.30 (UTC)
    const nightEvent = new Date('2027-01-14T21:30:00Z');
    expect(isAttendanceOpen(nightEvent, new Date('2027-01-14T12:00:00Z'))).toBe(
      false,
    );
    expect(isAttendanceOpen(nightEvent, new Date('2027-01-14T21:00:00Z'))).toBe(
      true,
    );
  });

  it('etkinlikten sonra da açık kalır', () => {
    expect(isAttendanceOpen(startsAt, new Date('2027-03-01T09:00:00Z'))).toBe(
      true,
    );
  });
});
