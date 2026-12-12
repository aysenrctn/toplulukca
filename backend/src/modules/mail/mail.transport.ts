import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';
import type { EnvironmentVariables } from '../../config/env.validation.js';

export const MAIL_TRANSPORT = Symbol('MAIL_TRANSPORT');

export interface OutgoingMail {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** E-postayı fiilen ileten parça. Gerçek sürümü SMTP'dir; testlerde sahtesi kullanılır. */
export interface MailTransport {
  sendMail(mail: OutgoingMail): Promise<unknown>;
}

/**
 * SMTP_HOST boşken kullanılır (yalnızca geliştirme): e-postayı göndermez, konsola yazar.
 * Böylece posta sunucusu kurmadan sıfırlama/doğrulama bağlantısı konsoldan alınabilir.
 * Canlıda SMTP_HOST zorunludur (bkz. env.validation.ts); bağlantılar canlı loglarına düşmez.
 */
export class ConsoleMailTransport implements MailTransport {
  private readonly logger = new Logger('Mail');

  sendMail(mail: OutgoingMail): Promise<void> {
    this.logger.log(
      `SMTP_HOST boş: e-posta gönderilmedi, içeriği aşağıda.\nKime: ${mail.to}\nKonu: ${mail.subject}\n\n${mail.text}`,
    );
    return Promise.resolve();
  }
}

/** Ortam değişkenlerine göre SMTP ya da konsol aktarımını kurar (plan 7.13). */
export function createMailTransport(
  config: ConfigService<EnvironmentVariables, true>,
): MailTransport {
  const host = config.get('SMTP_HOST', { infer: true });
  if (!host) return new ConsoleMailTransport();

  const port = config.get('SMTP_PORT', { infer: true });
  const user = config.get('SMTP_USER', { infer: true });
  const pass = config.get('SMTP_PASS', { infer: true });

  return createTransport({
    host,
    port,
    // 465: bağlantı baştan şifreli. Diğer portlarda sunucu destekliyorsa STARTTLS'e geçilir.
    secure: port === 465,
    auth: user ? { user, pass: pass ?? '' } : undefined,
    // Posta sunucusu yanıt vermezse istek sonsuza kadar beklemez.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
}
