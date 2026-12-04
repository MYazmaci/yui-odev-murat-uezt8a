import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { RedisService } from '../redis/redis.service';

@Injectable()
export class HealthService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly redisService: RedisService,
  ) {}

  async checkReadiness() {
    const [postgres, redis] = await Promise.allSettled([
      this.checkPostgres(),
      this.checkRedis(),
    ]);

    const postgresUp = postgres.status === 'fulfilled';
    const redisUp = redis.status === 'fulfilled';

    return {
      status: postgresUp && redisUp ? 'ok' : 'unavailable',

      services: {
        postgres: postgresUp ? 'up' : 'down',
        redis: redisUp ? 'up' : 'down',
      },

      timestamp: new Date().toISOString(),
    };
  }

  private async checkPostgres(): Promise<void> {
    await this.dataSource.query('SELECT 1');
  }

  private async checkRedis(): Promise<void> {
    const result = await this.redisService.ping();

    if (result !== 'PONG') {
      throw new Error('Redis health check failed');
    }
  }
}
