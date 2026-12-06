import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';

import { RuntimeModule } from './runtime.module';

import { EnvironmentVariables } from './config/env.validation';

import { configureHttpSecurity } from './common/config/http-security.config';

import { configureSwagger } from './common/config/swagger.config';

/** Uygulamayı başlatır ve ortak yapılandırmaları yükler. */
async function bootstrap() {
  const app = await NestFactory.create(RuntimeModule);

  configureHttpSecurity(app);

  const configService =
    app.get<ConfigService<EnvironmentVariables>>(ConfigService);

  const port = configService.getOrThrow('PORT', {
    infer: true,
  });

  const environment = configService.getOrThrow('NODE_ENV', {
    infer: true,
  });

  const swaggerEnabled = configService.getOrThrow('SWAGGER_ENABLED', {
    infer: true,
  });

  // Swagger geliştirme ortamında veya açıkça izin verildiğinde yayınlanır.
  if (environment !== 'production' || swaggerEnabled === 'true') {
    configureSwagger(app);
  }

  app.enableShutdownHooks();

  await app.listen(port);
}

void bootstrap();
