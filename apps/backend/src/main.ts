import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';

import { RuntimeModule } from './runtime.module';
import { EnvironmentVariables } from './config/env.validation';

async function bootstrap() {
  const app = await NestFactory.create(RuntimeModule);

  const configService =
    app.get<ConfigService<EnvironmentVariables>>(ConfigService);

  const port = configService.getOrThrow('PORT', {
    infer: true,
  });

  app.enableShutdownHooks();

  await app.listen(port);
}

void bootstrap();
