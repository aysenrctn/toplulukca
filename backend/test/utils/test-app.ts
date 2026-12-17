import type { INestApplication, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module.js';
import { setupApp } from '../../src/app.setup.js';
import { MailService } from '../../src/modules/mail/mail.service.js';
import { setupSwagger } from '../../src/swagger.js';
import { FakeMailService } from './fake-mail.js';

export interface TestApp {
  app: INestApplication<App>;
  dataSource: DataSource;
  /** Gerçek gönderim yapmayan sahte posta servisi; gönderilenler `mail.sent` içindedir. */
  mail: FakeMailService;
}

export interface TestAppOptions {
  /** Yalnızca teste özel ek controller'lar (ör. guard'ları sınamak için). */
  controllers?: Type<unknown>[];
  /** API dokümanını (`/api/docs`) da kurar; main.ts'te olduğu gibi. */
  swagger?: boolean;
}

/**
 * Gerçek AppModule'ü, main.ts ile aynı ayarlarla (setupApp) test veritabanına bağlar.
 * Tek fark: e-postalar gönderilmez, `mail` içinde saklanır.
 */
export async function createTestApp(
  options: TestAppOptions = {},
): Promise<TestApp> {
  const mail = new FakeMailService();
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers: options.controllers ?? [],
  })
    .overrideProvider(MailService)
    .useValue(mail)
    .compile();

  const app = moduleRef.createNestApplication<INestApplication<App>>();
  setupApp(app);
  if (options.swagger) {
    setupSwagger(app);
  }
  await app.init();

  const dataSource = app.get(DataSource);
  assertTestDatabase(dataSource);

  return { app, dataSource, mail };
}

/** Testlerin geliştirme veritabanına dokunmadığından emin olur. */
export function assertTestDatabase(dataSource: DataSource): void {
  const { database } = dataSource.driver;
  if (!database?.endsWith('_test')) {
    throw new Error(
      `Uygulama test veritabanına bağlanmadı (bağlanılan: "${database}").`,
    );
  }
}
