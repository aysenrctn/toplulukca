import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { SESSION_COOKIE } from './common/session/session.constants.js';
import { type EnvironmentVariables, NodeEnv } from './config/env.validation.js';

/** API dokümanının adresi (plan 2): http://localhost:3000/api/docs */
export const SWAGGER_PATH = 'api/docs';

export interface SwaggerDecision {
  enabled: boolean;
  /** Ayar ile ortam çeliştiğinde açılışta loglanacak uyarı. */
  warning?: string;
}

/**
 * Doküman açılsın mı: iki koşul birden gerekir, açıkça istenmiş olmalı (SWAGGER_ENABLED=true)
 * ve canlı ortam olmamalı. Canlıda true verilmişse yine kapalı kalır ve uyarı döner.
 */
export function isSwaggerEnabled(
  env: Pick<EnvironmentVariables, 'NODE_ENV' | 'SWAGGER_ENABLED'>,
): SwaggerDecision {
  const requested = env.SWAGGER_ENABLED === 'true';
  if (env.NODE_ENV === NodeEnv.Production) {
    return requested
      ? {
          enabled: false,
          warning:
            'SWAGGER_ENABLED=true yok sayıldı: canlıda (NODE_ENV=production) API dokümanı açılmaz.',
        }
      : { enabled: false };
  }
  return { enabled: requested };
}

/**
 * OpenAPI dokümanını `/api/docs` adresinde yayımlar; ham JSON `/api/docs-json` adresindedir.
 * DTO alanları, nest-cli.json'daki `@nestjs/swagger` eklentisiyle derleme sırasında
 * class-validator kurallarından ve tiplerden kendiliğinden okunur.
 * Yalnızca SWAGGER_ENABLED=true iken ve canlı dışında açılır (main.ts); API'nin haritası
 * herkese gösterilmez.
 */
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Toplulukça API')
    .setDescription(
      'Toplulukça REST API (v1). Hatalar her zaman `{ statusCode, code, message }` ' +
        'biçiminde döner; `code` listesi docs/backend-plan.md 6.1 bölümündedir. ' +
        'Oturum, giriş yapınca gelen httpOnly cookie ile taşınır.',
    )
    .setVersion('1')
    .addCookieAuth(SESSION_COOKIE)
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup(SWAGGER_PATH, app, document, {
    jsonDocumentUrl: `${SWAGGER_PATH}-json`,
    swaggerOptions: { withCredentials: true },
  });
}
