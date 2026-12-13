import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { API_PREFIX, setupApp } from './app.setup.js';
import { type EnvironmentVariables, NodeEnv } from './config/env.validation.js';
import { setupSwagger, SWAGGER_PATH } from './swagger.js';

async function bootstrap(): Promise<void> {
  const app = setupApp(await NestFactory.create(AppModule));
  const config = app.get(ConfigService<EnvironmentVariables, true>);
  const port = config.get('PORT', { infer: true });
  // İki koşul birden: açıkça istenmiş olmalı ve canlı ortam olmamalı.
  const swaggerEnabled =
    config.get('SWAGGER_ENABLED', { infer: true }) === 'true' &&
    config.get('NODE_ENV', { infer: true }) !== NodeEnv.Production;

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
