import { Test, TestingModule } from '@nestjs/testing';
import { jest } from '@jest/globals';
import { DataSource } from 'typeorm';

import { HealthService } from './health.service';
import { RedisService } from '../redis/redis.service';

describe('HealthService', () => {
  let service: HealthService;
  let module: TestingModule;

  const mockDataSource = {
    query: jest.fn<() => Promise<unknown>>(),
  };

  const mockRedisService = {
    ping: jest.fn<() => Promise<string>>(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    mockDataSource.query.mockResolvedValue([{ result: 1 }]);
    mockRedisService.ping.mockResolvedValue('PONG');

    module = await Test.createTestingModule({
      providers: [
        HealthService,
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
      ],
    }).compile();

    service = module.get<HealthService>(HealthService);
  });

  afterEach(async () => {
    await module.close();
  });

  it('should return ok when all services are available', async () => {
    const result = await service.checkReadiness();

    expect(result.status).toBe('ok');
    expect(result.services).toEqual({
      postgres: 'up',
      redis: 'up',
    });
  });

  it('should return unavailable when PostgreSQL is down', async () => {
    mockDataSource.query.mockRejectedValue(new Error('Database unavailable'));

    const result = await service.checkReadiness();

    expect(result.status).toBe('unavailable');
    expect(result.services).toEqual({
      postgres: 'down',
      redis: 'up',
    });
  });

  it('should return unavailable when Redis is down', async () => {
    mockRedisService.ping.mockRejectedValue(new Error('Redis unavailable'));

    const result = await service.checkReadiness();

    expect(result.status).toBe('unavailable');
    expect(result.services).toEqual({
      postgres: 'up',
      redis: 'down',
    });
  });

  it('should return unavailable when both services are down', async () => {
    mockDataSource.query.mockRejectedValue(new Error('Database unavailable'));

    mockRedisService.ping.mockRejectedValue(new Error('Redis unavailable'));

    const result = await service.checkReadiness();

    expect(result.status).toBe('unavailable');
    expect(result.services).toEqual({
      postgres: 'down',
      redis: 'down',
    });
  });

  it('should detect an invalid Redis ping response', async () => {
    mockRedisService.ping.mockResolvedValue('INVALID');

    const result = await service.checkReadiness();

    expect(result.status).toBe('unavailable');
    expect(result.services.redis).toBe('down');
  });
});
