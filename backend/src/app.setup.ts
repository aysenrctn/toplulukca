import type { INestApplication } from '@nestjs/common';

export const API_PREFIX = 'api/v1';

/**
 * Uygulamanın genel ayarları. main.ts ve e2e testleri aynı fonksiyonu çağırır;
 * böylece testler gerçek uygulamayla aynı ayarlarla çalışır.
 * (ValidationPipe, hata filtresi, helmet, CORS gibi ayarlar ilgili dallarda buraya eklenir.)
 */
export function setupApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix(API_PREFIX);
  app.enableShutdownHooks();
  return app;
}
