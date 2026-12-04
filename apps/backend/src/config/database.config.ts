import { ConfigService } from '@nestjs/config';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';

import type { EnvironmentVariables } from './env.validation';

export function createDatabaseConfig(
  configService: ConfigService<EnvironmentVariables>,
): TypeOrmModuleOptions {
  return {
    type: 'postgres',

    host: configService.getOrThrow('DB_HOST', {
      infer: true,
    }),

    port: configService.getOrThrow('DB_PORT', {
      infer: true,
    }),

    username: configService.getOrThrow('DB_USER', {
      infer: true,
    }),

    password: configService.getOrThrow('DB_PASSWORD', {
      infer: true,
    }),

    database: configService.getOrThrow('DB_NAME', {
      infer: true,
    }),

    autoLoadEntities: true,
    synchronize: false,
    migrationsRun: false,
    logging: false,

    retryAttempts: 3,
    retryDelay: 1000,
  };
}
