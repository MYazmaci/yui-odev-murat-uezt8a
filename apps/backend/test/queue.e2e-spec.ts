import { Queue, Worker, QueueEvents } from 'bullmq';

import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';

import { validateEnv } from '../src/config/env.validation';

import { ImportQueueService } from '../src/queue/services/import-queue.service';

import { ImportQueueData } from '../src/queue/interfaces/import-queue-data.interface';

import {
  IMPORT_JOB_NAME,
  IMPORT_WORKER_CONCURRENCY,
} from '../src/queue/constants/queue.constants';

describe('Import Queue (integration)', () => {
  let queue: Queue<ImportQueueData>;
  let worker: Worker<ImportQueueData>;
  let queueEvents: QueueEvents;
  let service: ImportQueueService;

  // Diğer kuyruklardan bağımsız bir test kuyruğu oluşturur.
  const queueName = `customer-imports-test-${randomUUID()}`;

  /** Gerçek Redis bağlantısını ve test kuyruğunu hazırlar. */
  /** Gerçek Redis bağlantısını ve test kuyruğunu hazırlar. */
  beforeAll(async () => {
    // Projenin ana dizinindeki .env dosyasını bulur.
    const envPath = resolve(__dirname, '../../../.env');

    // Environment değişkenlerini dosyadan okur.
    const fileEnv = existsSync(envPath)
      ? parseEnv(readFileSync(envPath, 'utf8'))
      : {};

    // Environment değişkenlerini doğrular.
    const env = validateEnv({
      ...fileEnv,
      ...process.env,
    });

    // Redis bağlantı bilgilerini oluşturur.
    const connection = {
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
    };

    // İzole test kuyruğunu oluşturur.
    queue = new Queue<ImportQueueData>(queueName, {
      connection,
      defaultJobOptions: {
        attempts: 1,
      },
    });

    // Kuyruk olaylarını takip edecek bağlantıyı oluşturur.
    queueEvents = new QueueEvents(queueName, {
      connection,
    });

    // Redis bağlantılarının hazır olmasını bekler.
    await queue.waitUntilReady();
    await queueEvents.waitUntilReady();

    // Producer servisinin instance'ını oluşturur.
    service = new ImportQueueService(queue);
  }, 15_000);

  /** Worker bağlantılarını ve yalnızca test kuyruğunu temizler. */
  afterAll(async () => {
    try {
      if (worker) {
        await worker.close();
      }
    } finally {
      try {
        if (queueEvents) {
          await queueEvents.close();
        }
      } finally {
        if (queue) {
          try {
            await queue.obliterate();
          } finally {
            await queue.close();
          }
        }
      }
    }
  });

  /** Gerçek kuyruk, benzersiz iş ve concurrency davranışını doğrular. */
  it('should enqueue unique jobs and process them concurrently', async () => {
    const jobIds = [randomUUID(), randomUUID(), randomUUID()];

    // Üç farklı işi Redis kuyruğuna gönderir.
    for (const id of jobIds) {
      await service.enqueueImport(id);
    }

    // İlk işi tekrar göndermeyi dener.
    await service.enqueueImport(jobIds[0]);

    // Aynı Job ID ikinci kez eklenmemelidir.
    expect(await queue.getWaitingCount()).toBe(3);

    let activeJobs = 0;
    let maxActiveJobs = 0;

    const processedJobs: string[] = [];

    // Gerçek BullMQ worker'ını başlatır.
    worker = new Worker<ImportQueueData>(
      queueName,

      /** İşleme süresini simüle ederek concurrency ölçer. */
      async (job) => {
        activeJobs++;

        maxActiveJobs = Math.max(maxActiveJobs, activeJobs);

        try {
          expect(job.name).toBe(IMPORT_JOB_NAME);

          // Asenkron bir işlemi simüle eder.
          await delay(200);

          processedJobs.push(job.data.importJobId);

          return job.data.importJobId;
        } finally {
          activeJobs--;
        }
      },

      {
        connection: queue.opts.connection!,
        concurrency: IMPORT_WORKER_CONCURRENCY,
      },
    );

    await worker.waitUntilReady();

    // Bütün işlerin tamamlanmasını bekler.
    const results = await Promise.all(
      jobIds.map(async (id) => {
        const job = await queue.getJob(id);

        if (!job) {
          throw new Error('Queue job not found');
        }

        return job.waitUntilFinished(queueEvents, 5000);
      }),
    );

    expect(results.sort()).toEqual([...jobIds].sort());

    expect(processedJobs.sort()).toEqual([...jobIds].sort());

    expect(maxActiveJobs).toBe(IMPORT_WORKER_CONCURRENCY);

    expect(await queue.getCompletedCount()).toBe(3);

    expect(await queue.getFailedCount()).toBe(0);

    expect(await queue.getWaitingCount()).toBe(0);
  }, 15_000);
});
