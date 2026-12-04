import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

import type { EnvironmentVariables } from '../config/env.validation';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);

  private readonly client: Redis;

  constructor(configService: ConfigService<EnvironmentVariables>) {
    this.client = new Redis({
      host: configService.getOrThrow('REDIS_HOST', {
        infer: true,
      }),

      port: configService.getOrThrow('REDIS_PORT', {
        infer: true,
      }),

      lazyConnect: true,
      connectTimeout: 5000,
      commandTimeout: 2000,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
    });

    this.client.on('error', () => {
      this.logger.warn('Redis connection error');
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.client.connect();

      this.logger.log('Redis connection established');
    } catch (error) {
      this.client.disconnect();
      throw error;
    }
  }

  async ping(): Promise<string> {
    return this.client.ping();
  }

  onModuleDestroy(): void {
    this.client.disconnect();

    this.logger.log('Redis connection closed');
  }
}
