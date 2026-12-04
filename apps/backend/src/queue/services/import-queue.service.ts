import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

import {
  IMPORT_QUEUE_NAME,
  IMPORT_JOB_NAME,
} from '../constants/queue.constants';

import { ImportQueueData } from '../interfaces/import-queue-data.interface';

@Injectable()
export class ImportQueueService {
  private readonly logger = new Logger(ImportQueueService.name);

  constructor(
    @InjectQueue(IMPORT_QUEUE_NAME)
    private readonly importQueue: Queue<ImportQueueData>,
  ) {}

  /** Aktarım kaydını arka plan işlem kuyruğuna ekler. */
  async enqueueImport(importJobId: string): Promise<void> {
    await this.importQueue.add(
      IMPORT_JOB_NAME,
      {
        importJobId,
      },
      {
        jobId: importJobId,
      },
    );

    this.logger.log(`Import job enqueued: ${importJobId}`);
  }
  /** Kuyrukta bulunmayan aktarım kaydını yeniden kuyruğa ekler. */
  async enqueueIfMissing(importJobId: string): Promise<boolean> {
    const existingJob = await this.importQueue.getJob(importJobId);

    if (existingJob) {
      return false;
    }

    await this.enqueueImport(importJobId);

    return true;
  }
  /** Aktarım işinin Redis kuyruğundaki güncel durumunu getirir. */
  async getImportState(importJobId: string) {
    const job = await this.importQueue.getJob(importJobId);

    if (!job) {
      return 'unknown' as const;
    }

    return job.getState();
  }
}
