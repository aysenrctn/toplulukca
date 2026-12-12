import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailService } from './mail.service.js';
import { MAIL_TRANSPORT, createMailTransport } from './mail.transport.js';

/** E-posta gönderen modül: `imports: [MailModule]` ile alınır, `MailService` kullanılır. */
@Module({
  providers: [
    {
      provide: MAIL_TRANSPORT,
      inject: [ConfigService],
      useFactory: createMailTransport,
    },
    MailService,
  ],
  exports: [MailService],
})
export class MailModule {}
