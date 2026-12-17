import { mailTemplates } from './index.js';
import {
  type NotificationMailName,
  notificationMailSubjects,
} from './notifications.js';

describe('bildirim e-postası şablonları', () => {
  const data = {
    fullName: 'Ayşe Yılmaz',
    communityName: 'Kodlama Kulübü',
    eventTitle: 'Açık Kaynak Günü',
    link: 'https://toplulukca.example/k/kodlama-kulubu',
  };
  const names: NotificationMailName[] = [
    'membership-approved',
    'membership-rejected',
    'event-cancelled',
    'event-updated',
    'admin-permissions-changed',
  ];

  it.each(names)(
    '%s: ad, topluluk ve bağlantı hem düz metinde hem HTMLde yer alır',
    (name) => {
      const mail = mailTemplates[name](data);

      expect(mail.text).toContain('Merhaba Ayşe Yılmaz,');
      expect(mail.text).toContain('Kodlama Kulübü');
      expect(mail.text).toContain(data.link);
      expect(mail.html).toContain(`href="${data.link}"`);
    },
  );

  it.each(['event-cancelled', 'event-updated'] as const)(
    '%s: etkinlik başlığı yazılır',
    (name) => {
      expect(mailTemplates[name](data).text).toContain('"Açık Kaynak Günü"');
    },
  );

  it('kabul ve ret metinleri "sen" diye hitap eder (karar #22)', () => {
    expect(mailTemplates['membership-approved'](data).text).toContain(
      'Artık topluluğun üyesisin.',
    );
    expect(mailTemplates['membership-rejected'](data).text).toContain(
      'yeniden başvurabilirsin',
    );
    for (const name of names) {
      expect(mailTemplates[name](data).text).not.toMatch(/\bsiz\b|nız\b|niz\b/);
    }
  });

  it('topluluk adı ve etkinlik başlığı HTML olarak çalışmaz', () => {
    const mail = mailTemplates['event-cancelled']({
      ...data,
      communityName: '<b>Kulüp</b>',
      eventTitle: '<script>alert(1)</script>',
    });

    expect(mail.html).not.toContain('<script>');
    expect(mail.html).not.toContain('<b>Kulüp</b>');
    expect(mail.html).toContain('&lt;script&gt;');
  });

  it('admin-permissions-changed: izin ya da kişi adı yazmaz, şifre uyarısı içerir', () => {
    const mail = mailTemplates['admin-permissions-changed']({
      fullName: 'Ayşe Yılmaz',
      communityName: 'Kodlama Kulübü',
      link: data.link,
    });

    expect(mail.text).toContain(
      'Kodlama Kulübü topluluğunun yönetici yetkilerinde bir değişiklik oldu.',
    );
    expect(mail.text).toContain(
      'Bu değişikliği beklemiyorsan şifreni değiştir',
    );
    for (const permission of [
      'MEMBERS',
      'EVENTS',
      'ANNOUNCEMENTS',
      'COMMUNITY',
      'ADMINS',
    ]) {
      expect(mail.text).not.toContain(permission);
    }
  });

  it('konu satırları', () => {
    expect(notificationMailSubjects['membership-approved'](data)).toBe(
      'Kodlama Kulübü: başvurun kabul edildi',
    );
    expect(notificationMailSubjects['membership-rejected'](data)).toBe(
      'Kodlama Kulübü: başvurun hakkında',
    );
    expect(notificationMailSubjects['event-cancelled'](data)).toBe(
      'Etkinlik iptal edildi: Açık Kaynak Günü',
    );
    expect(notificationMailSubjects['event-updated'](data)).toBe(
      'Etkinlikte değişiklik: Açık Kaynak Günü',
    );
    expect(notificationMailSubjects['admin-permissions-changed'](data)).toBe(
      'Kodlama Kulübü: yönetici yetkilerinde değişiklik',
    );
  });
});
