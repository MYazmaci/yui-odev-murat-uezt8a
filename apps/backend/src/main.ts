import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';

import { AppModule } from './app.module';
import { EnvironmentVariables } from './config/env.validation';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const configService =
    app.get<ConfigService<EnvironmentVariables>>(ConfigService);

  const port = configService.getOrThrow('PORT', {
    infer: true,
  });

  app.enableShutdownHooks();

  await app.listen(port);
}

void bootstrap();
