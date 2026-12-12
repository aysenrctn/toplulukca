import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { HttpExceptionFilter } from './common/errors/http-exception.filter.js';
import { jsonOnly } from './common/security/json-only.middleware.js';
import { parseTrustProxy } from './common/security/trust-proxy.js';
import { createValidationPipe } from './common/validation/validation.pipe.js';
import type { EnvironmentVariables } from './config/env.validation.js';

export const API_PREFIX = 'api/v1';

/**
 * Uygulamanın genel ayarları. main.ts ve e2e testleri aynı fonksiyonu çağırır;
 * böylece testler gerçek uygulamayla aynı ayarlarla çalışır.
 * Guard'lar (CSRF `Origin` kontrolü, istek sınırı) CommonModule'de tanımlıdır.
 */
export function setupApp(app: INestApplication): INestApplication {
  const config = app.get(ConfigService<EnvironmentVariables, true>);
  const appOrigin = new URL(config.get('APP_URL', { infer: true })).origin;

  // Gerçek IP (plan 7.2.3): yalnızca bilinen aradaki sunuculara güvenilir.
  (app as NestExpressApplication).set(
    'trust proxy',
    parseTrustProxy(config.get('TRUST_PROXY', { infer: true })),
  );

  app.setGlobalPrefix(API_PREFIX);
  app.use(helmet());
  // CORS: yalnızca sitenin adresi, cookie ile (plan 7.2.2).
  app.enableCors({ origin: appOrigin, credentials: true });
  app.use(jsonOnly);
  app.use(cookieParser());
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableShutdownHooks();
  return app;
}
