import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { HttpExceptionFilter } from './common/errors/http-exception.filter.js';
import { createValidationPipe } from './common/validation/validation.pipe.js';

export const API_PREFIX = 'api/v1';

/**
 * Uygulamanın genel ayarları. main.ts ve e2e testleri aynı fonksiyonu çağırır;
 * böylece testler gerçek uygulamayla aynı ayarlarla çalışır.
 * (helmet, CORS ve istek sınırı güvenlik adımında buraya eklenir.)
 */
export function setupApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix(API_PREFIX);
  app.use(cookieParser());
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableShutdownHooks();
  return app;
}
