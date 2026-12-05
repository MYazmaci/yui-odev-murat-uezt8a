import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';

import { RuntimeModule } from './runtime.module';
import { EnvironmentVariables } from './config/env.validation';

import { configureHttpSecurity } from './common/config/http-security.config';

async function bootstrap() {
  const app = await NestFactory.create(RuntimeModule);

  configureHttpSecurity(app);

  const configService =
    app.get<ConfigService<EnvironmentVariables>>(ConfigService);

  const port = configService.getOrThrow('PORT', {
    infer: true,
  });

  app.enableShutdownHooks();

  await app.listen(port);
}

void bootstrap();
