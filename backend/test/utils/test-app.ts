import type { INestApplication, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module.js';
import { setupApp } from '../../src/app.setup.js';

export interface TestApp {
  app: INestApplication<App>;
  dataSource: DataSource;
}

export interface TestAppOptions {
  /** Yalnızca teste özel ek controller'lar (ör. guard'ları sınamak için). */
  controllers?: Type<unknown>[];
}

/** Gerçek AppModule'ü, main.ts ile aynı ayarlarla (setupApp) test veritabanına bağlar. */
export async function createTestApp(
  options: TestAppOptions = {},
): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers: options.controllers ?? [],
  }).compile();

  const app = moduleRef.createNestApplication<INestApplication<App>>();
  setupApp(app);
  await app.init();

  const dataSource = app.get(DataSource);
  assertTestDatabase(dataSource);

  return { app, dataSource };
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
