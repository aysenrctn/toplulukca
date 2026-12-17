import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { API_PREFIX, setupApp } from './app.setup.js';
import type { EnvironmentVariables } from './config/env.validation.js';
import { isSwaggerEnabled, setupSwagger, SWAGGER_PATH } from './swagger.js';

async function bootstrap(): Promise<void> {
  const app = setupApp(await NestFactory.create(AppModule));
  const config = app.get(ConfigService<EnvironmentVariables, true>);
  const port = config.get('PORT', { infer: true });
  const swagger = isSwaggerEnabled({
    NODE_ENV: config.get('NODE_ENV', { infer: true }),
    SWAGGER_ENABLED: config.get('SWAGGER_ENABLED', { infer: true }),
  });
  const swaggerEnabled = swagger.enabled;

  if (swagger.warning) {
    Logger.warn(swagger.warning, 'Bootstrap');
  }
  if (swaggerEnabled) {
    setupSwagger(app);
  }

  await app.listen(port);
  Logger.log(`API hazır: http://localhost:${port}/${API_PREFIX}`, 'Bootstrap');
  if (swaggerEnabled) {
    Logger.log(
      `API dokümanı: http://localhost:${port}/${SWAGGER_PATH}`,
      'Bootstrap',
    );
  }
}

await bootstrap();
