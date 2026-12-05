import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { resolve } from 'node:path';

import { AppController } from './app.controller';
import { AppService } from './app.service';

import { validateEnv } from './config/env.validation';
import { createDatabaseConfig } from './config/database.config';

import { RedisModule } from './redis/redis.module';
import { HealthModule } from './health/health.module';
import { DatabaseModule } from './database/database.module';

import { ImportsModule } from './imports/imports.module';

import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';

import { APP_GUARD, APP_FILTER } from '@nestjs/core';

import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: resolve(process.cwd(), '../../.env'),
      validate: validateEnv,
      cache: true,
    }),

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: createDatabaseConfig,
    }),

    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 120,
      },
    ]),

    DatabaseModule,
    RedisModule,
    HealthModule,
    ImportsModule,
  ],

  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
})
export class AppModule {}
