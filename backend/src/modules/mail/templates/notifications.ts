import { type RenderedMail, renderLayout } from './layout.js';

/**
 * Bildirim e-postaları (plan 7.9, 7.13). Bekleyen bildirimleri gönderen zamanlanmış iş
 * kullanır. Hitap "sen"dir (karar #22).
 *
 * Kural (US-10): e-postada başka bir kullanıcıya ait bilgi yer almaz. Yalnızca alıcının
 * kendi adı, topluluğun adı ve etkinliğin başlığı yazılır; ayrıntı bağlantıdaki sayfadadır.
 */
export interface NotificationMailData {
  'membership-approved': {
    fullName: string;
    communityName: string;
    link: string;
  };
  'membership-rejected': {
    fullName: string;
    communityName: string;
    link: string;
  };
  'event-cancelled': {
    fullName: string;
    communityName: string;
    eventTitle: string;
    link: string;
  };
  'event-updated': {
    fullName: string;
    communityName: string;
    eventTitle: string;
    link: string;
  };
  /** Hangi iznin ya da kimin izninin değiştiği yazılmaz (plan 3.4); ayrıntı yönetici listesinde. */
  'admin-permissions-changed': {
    fullName: string;
    communityName: string;
    link: string;
  };
}

export type NotificationMailName = keyof NotificationMailData;

/** Bildirim e-postalarının konu satırları; şablonla aynı yerde dursun diye burada. */
export const notificationMailSubjects: {
  [Name in NotificationMailName]: (data: NotificationMailData[Name]) => string;
} = {
  'membership-approved': ({ communityName }) =>
    `${communityName}: başvurun kabul edildi`,
  'membership-rejected': ({ communityName }) =>
    `${communityName}: başvurun hakkında`,
  'event-cancelled': ({ eventTitle }) => `Etkinlik iptal edildi: ${eventTitle}`,
  'event-updated': ({ eventTitle }) => `Etkinlikte değişiklik: ${eventTitle}`,
  'admin-permissions-changed': ({ communityName }) =>
    `${communityName}: yönetici yetkilerinde değişiklik`,
};

/** Bu e-postayı neden aldığını söyleyen not; ayar sayfası adresi gelince bağlantı eklenecek (13. bölüm, #14). */
const WHY_NOTE =
  "Bu e-postayı Toplulukça'da e-posta bildirimlerin açık olduğu için aldın.";

export const notificationMailTemplates: {
  [Name in NotificationMailName]: (
    data: NotificationMailData[Name],
  ) => RenderedMail;
} = {
  'membership-approved': ({ fullName, communityName, link }) =>
    renderLayout({
      fullName,
      paragraphs: [
        `${communityName} topluluğuna yaptığın başvuru kabul edildi. Artık topluluğun üyesisin.`,
        'Topluluğun etkinliklerini ve duyurularını topluluk sayfasından takip edebilirsin.',
      ],
      action: { label: 'Topluluk sayfasına git', url: link },
      notes: [WHY_NOTE],
    }),

  'membership-rejected': ({ fullName, communityName, link }) =>
    renderLayout({
      fullName,
      paragraphs: [
        `${communityName} topluluğuna yaptığın başvuru bu sefer kabul edilmedi.`,
        'İstersen daha sonra topluluk sayfasından yeniden başvurabilirsin.',
      ],
      action: { label: 'Topluluk sayfasına git', url: link },
      notes: [WHY_NOTE],
    }),

  'event-cancelled': ({ fullName, communityName, eventTitle, link }) =>
    renderLayout({
      fullName,
      paragraphs: [
        `${communityName} topluluğunun "${eventTitle}" etkinliği iptal edildi. Kaydın olduğu için sana haber veriyoruz.`,
        'İptal hakkındaki bilgiyi etkinlik sayfasında görebilirsin.',
      ],
      action: { label: 'Etkinlik sayfasına git', url: link },
      notes: [WHY_NOTE],
    }),

  'event-updated': ({ fullName, communityName, eventTitle, link }) =>
    renderLayout({
      fullName,
      paragraphs: [
        `${communityName} topluluğunun "${eventTitle}" etkinliğinin tarihi ya da yeri değişti. Kaydın olduğu için sana haber veriyoruz.`,
        'Güncel tarih ve yeri etkinlik sayfasından kontrol et.',
      ],
      action: { label: 'Etkinlik sayfasına git', url: link },
      notes: [WHY_NOTE],
    }),

  // Karar (16 Aralık 2026): hesabı çalınan yönetici siteye girmese de fark edebilsin.
  'admin-permissions-changed': ({ fullName, communityName, link }) =>
    renderLayout({
      fullName,
      paragraphs: [
        `${communityName} topluluğunun yönetici yetkilerinde bir değişiklik oldu. Kimin hangi yetkisi olduğunu yönetim panelindeki yönetici listesinde görebilirsin.`,
        'Bu değişikliği beklemiyorsan şifreni değiştir ve topluluğun diğer yöneticilerine haber ver.',
      ],
      action: { label: 'Topluluk sayfasına git', url: link },
      notes: [WHY_NOTE],
    }),
};
