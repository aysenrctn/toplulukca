import { jest } from '@jest/globals';
import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';
import type { EnvironmentVariables } from '../../config/env.validation.js';
import { MailService } from './mail.service.js';
import {
  ConsoleMailTransport,
  type MailTransport,
  type OutgoingMail,
  createMailTransport,
} from './mail.transport.js';

const configWith = (values: Record<string, unknown>) =>
  ({
    get: (name: string) => values[name],
  }) as unknown as ConfigService<EnvironmentVariables, true>;

const resetMail = {
  to: 'kisi@example.com',
  subject: 'Toplulukça şifre sıfırlama',
  template: 'password-reset',
  data: {
    fullName: 'Ayşe Yılmaz',
    link: 'https://toplulukca.example/sifre-sifirla?token=abc',
    validForHours: 1,
  },
} as const;

describe('MailService', () => {
  const config = configWith({ MAIL_FROM: 'Toplulukça <bildirim@example.com>' });

  it('şablonu doldurup gönderen adresiyle birlikte aktarıma verir', async () => {
    const sent: OutgoingMail[] = [];
    const transport: MailTransport = {
      sendMail: (mail) => {
        sent.push(mail);
        return Promise.resolve();
      },
    };

    await new MailService(transport, config).send(resetMail);

    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      from: 'Toplulukça <bildirim@example.com>',
      to: 'kisi@example.com',
      subject: 'Toplulukça şifre sıfırlama',
    });
    expect(sent[0].text).toContain(resetMail.data.link);
    expect(sent[0].html).toContain('Ayşe Yılmaz');
  });

  it('gönderim başarısız olursa hatayı çağırana iletir', async () => {
    const transport: MailTransport = {
      sendMail: () => Promise.reject(new Error('bağlantı reddedildi')),
    };

    await expect(
      new MailService(transport, config).send(resetMail),
    ).rejects.toThrow('bağlantı reddedildi');
  });

  it('ürettiği e-posta nodemailer tarafından kabul edilir (Türkçe karakterlerle)', async () => {
    // jsonTransport: ağa çıkmadan, nodemailer'ın oluşturduğu iletiyi geri verir.
    const nodemailer = createTransport({ jsonTransport: true });
    let info: { message: string } | undefined;
    const transport: MailTransport = {
      sendMail: async (mail) => {
        info = await nodemailer.sendMail(mail);
      },
    };

    await new MailService(transport, config).send(resetMail);

    const message = JSON.parse(info?.message ?? '{}') as {
      from: { address: string; name: string };
      to: Array<{ address: string }>;
      subject: string;
      text: string;
      html: string;
    };
    expect(message.from).toEqual({
      address: 'bildirim@example.com',
      name: 'Toplulukça',
    });
    expect(message.to).toEqual([{ address: 'kisi@example.com', name: '' }]);
    expect(message.subject).toBe('Toplulukça şifre sıfırlama');
    expect(message.text).toContain('Şifremi sıfırla');
    expect(message.html).toContain('Ayşe Yılmaz');
  });
});

describe('createMailTransport', () => {
  it('MAIL_TRANSPORT=console ise e-postayı göndermez, konsola yazar', async () => {
    const logged = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    const transport = createMailTransport(
      configWith({ MAIL_TRANSPORT: 'console', SMTP_PORT: 587 }),
    );

    expect(transport).toBeInstanceOf(ConsoleMailTransport);
    await transport.sendMail({
      from: 'a@example.com',
      to: 'kisi@example.com',
      subject: 'Konu',
      text: 'Bağlantı: https://x.example/?token=abc',
      html: '<p>x</p>',
    });

    expect(logged).toHaveBeenCalledTimes(1);
    expect(String(logged.mock.calls[0][0])).toContain(
      'https://x.example/?token=abc',
    );
    logged.mockRestore();
  });

  it('MAIL_TRANSPORT=smtp ise SMTP aktarımı kurar (bağlantı ilk gönderimde açılır)', () => {
    const transport = createMailTransport(
      configWith({
        MAIL_TRANSPORT: 'smtp',
        SMTP_HOST: 'smtp.example.com',
        SMTP_PORT: 465,
        SMTP_USER: 'kullanici',
        SMTP_PASS: 'parola',
      }),
    ) as MailTransport & {
      options: { host: string; port: number; secure: boolean };
    };

    expect(transport).not.toBeInstanceOf(ConsoleMailTransport);
    expect(transport.options).toMatchObject({
      host: 'smtp.example.com',
      port: 465,
      secure: true,
    });
  });
});
