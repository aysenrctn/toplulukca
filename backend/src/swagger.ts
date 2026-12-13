import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { SESSION_COOKIE } from './common/session/session.constants.js';

/** API dokümanının adresi (plan 2): http://localhost:3000/api/docs */
export const SWAGGER_PATH = 'api/docs';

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
