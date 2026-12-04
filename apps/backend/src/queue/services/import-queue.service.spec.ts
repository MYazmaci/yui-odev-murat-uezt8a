import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bullmq';
import { jest } from '@jest/globals';

import { ImportQueueService } from './import-queue.service';

import {
  IMPORT_QUEUE_NAME,
  IMPORT_JOB_NAME,
} from '../constants/queue.constants';

describe('ImportQueueService', () => {
  let service: ImportQueueService;
  let module: TestingModule;

  const importJobId = '550e8400-e29b-41d4-a716-446655440000';

  // Gerçek Redis kuyruğunu taklit eder.
  const queue = {
    add: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  };

  /** Her test öncesinde servis bağımlılıklarını hazırlar. */
  beforeEach(async () => {
    jest.resetAllMocks();

    queue.add.mockResolvedValue(undefined);

    module = await Test.createTestingModule({
      providers: [
        ImportQueueService,
        {
          provide: getQueueToken(IMPORT_QUEUE_NAME),
          useValue: queue,
        },
      ],
    }).compile();

    service = module.get(ImportQueueService);
  });

  /** Test tamamlandığında modülü kapatır. */
  afterEach(async () => {
    await module.close();
  });

  /** Aktarım numarasını doğru parametrelerle kuyruğa ekler. */
  it('should enqueue an import job', async () => {
    await service.enqueueImport(importJobId);

    expect(queue.add).toHaveBeenCalledTimes(1);

    expect(queue.add).toHaveBeenCalledWith(
      IMPORT_JOB_NAME,
      {
        importJobId,
      },
      {
        jobId: importJobId,
      },
    );
  });

  /** Redis hatasının çağıran katmana iletilmesini doğrular. */
  it('should propagate queue errors', async () => {
    queue.add.mockRejectedValueOnce(new Error('Redis connection failed'));

    await expect(service.enqueueImport(importJobId)).rejects.toThrow(
      'Redis connection failed',
    );
  });
});
