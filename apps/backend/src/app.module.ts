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

    DatabaseModule,
    RedisModule,
    HealthModule,
    ImportsModule,
  ],

  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
