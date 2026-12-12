import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../../config/env.validation.js';
import { MAIL_TRANSPORT, type MailTransport } from './mail.transport.js';
import {
  type MailTemplateData,
  type MailTemplateName,
  mailTemplates,
} from './templates/index.js';

export interface SendMailOptions<Name extends MailTemplateName> {
  to: string;
  subject: string;
  template: Name;
  data: MailTemplateData[Name];
}

/**
 * E-posta gönderir (plan 7.13, 8.3). Endpoint'i yoktur; `auth` ve `notifications` kullanır.
 *
 *   await mail.send({
 *     to: user.email,
 *     subject: 'Toplulukça şifre sıfırlama',
 *     template: 'password-reset',
 *     data: { fullName: user.fullName, link, validForHours: 1 },
 *   });
 *
 * Gönderim başarısız olursa hata fırlatır; ne yapılacağına çağıran karar verir
 * (bildirimlerde yeniden deneme, şifre sıfırlamada yalnızca loglama).
 */
@Injectable()
export class MailService {
  private readonly from: string;

  constructor(
    @Inject(MAIL_TRANSPORT) private readonly transport: MailTransport,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.from = config.get('MAIL_FROM', { infer: true });
  }

  async send<Name extends MailTemplateName>(
    options: SendMailOptions<Name>,
  ): Promise<void> {
    const { text, html } = mailTemplates[options.template](options.data);
    await this.transport.sendMail({
      from: this.from,
      to: options.to,
      subject: options.subject,
      text,
      html,
    });
  }
}
