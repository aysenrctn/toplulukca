import { type RenderedMail, renderLayout } from './layout.js';
import {
  type NotificationMailData,
  notificationMailTemplates,
} from './notifications.js';

/**
 * Şablonlar ve her birinin beklediği veri (plan 7.13).
 *
 * Yeni şablon eklemek için: buraya verisinin tipini, aşağıdaki `mailTemplates`'e
 * metnini yazın. `MailService.send` çağrısında şablon adı ve veri derleme sırasında denetlenir.
 */
// Bildirim şablonları (membership-approved, event-cancelled, ...) notifications.ts içindedir.
export interface MailTemplateData extends NotificationMailData {
  'password-reset': { fullName: string; link: string; validForHours: number };
  'email-verification': {
    fullName: string;
    link: string;
    validForHours: number;
  };
}

export type MailTemplateName = keyof MailTemplateData;

export const mailTemplates: {
  [Name in MailTemplateName]: (data: MailTemplateData[Name]) => RenderedMail;
} = {
  ...notificationMailTemplates,

  'password-reset': ({ fullName, link, validForHours }) =>
    renderLayout({
      fullName,
      paragraphs: [
        'Toplulukça hesabın için şifre sıfırlama isteği aldık. Yeni şifreni aşağıdaki bağlantıdan belirleyebilirsin.',
      ],
      action: { label: 'Şifremi sıfırla', url: link },
      notes: [
        `Bağlantı ${validForHours} saat geçerlidir ve yalnızca bir kez kullanılabilir.`,
        'Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin; şifren değişmez.',
      ],
    }),

  'email-verification': ({ fullName, link, validForHours }) =>
    renderLayout({
      fullName,
      paragraphs: [
        "Toplulukça'ya hoş geldin. Bu e-posta adresinin sana ait olduğunu aşağıdaki bağlantıyla doğrula.",
      ],
      action: { label: 'E-posta adresimi doğrula', url: link },
      notes: [
        `Bağlantı ${validForHours} saat geçerlidir ve yalnızca bir kez kullanılabilir.`,
        "Toplulukça'da hesap açmadıysan bu e-postayı yok sayabilirsin.",
      ],
    }),
};
