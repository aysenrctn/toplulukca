import type { SendMailOptions } from '../../src/modules/mail/mail.service.js';
import type { MailTemplateName } from '../../src/modules/mail/templates/index.js';

export type SentMail = SendMailOptions<MailTemplateName>;

/**
 * Testlerde `MailService`'in yerine geçer (plan 7.13): gerçek gönderim yapmaz,
 * "şu adrese şu şablon gönderildi" diye bakılabilsin diye gönderilenleri saklar.
 *
 *   expect(testApp.mail.sentTo('kisi@example.com')).toHaveLength(1);
 */
export class FakeMailService {
  sent: SentMail[] = [];
  /** `true` iken her gönderim, posta sunucusu kapalıymış gibi hata verir. */
  failing = false;

  send(options: SentMail): Promise<void> {
    if (this.failing) {
      return Promise.reject(new Error('Posta sunucusuna bağlanılamadı (test)'));
    }
    this.sent.push(options);
    return Promise.resolve();
  }

  sentTo(email: string, template?: MailTemplateName): SentMail[] {
    return this.sent.filter(
      (mail) =>
        mail.to === email &&
        (template === undefined || mail.template === template),
    );
  }

  /** Adrese gönderilen son e-postadaki bağlantının token'ı. */
  lastTokenFor(email: string, template: MailTemplateName): string {
    const mail = this.sentTo(email, template).at(-1);
    if (!mail) {
      throw new Error(
        `${email} adresine "${template}" e-postası gönderilmedi.`,
      );
    }
    const token = new URL(mail.data.link).searchParams.get('token');
    if (!token) throw new Error('E-postadaki bağlantıda token yok.');
    return token;
  }

  reset(): void {
    this.sent = [];
    this.failing = false;
  }
}
