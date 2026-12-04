import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';

import {
  IMPORT_QUEUE_NAME,
  IMPORT_JOB_NAME,
  IMPORT_WORKER_CONCURRENCY,
} from '../constants/queue.constants';

import { ImportQueueData } from '../interfaces/import-queue-data.interface';

import { ImportProcessingService } from '../../imports/services/import-processing.service';

@Processor(IMPORT_QUEUE_NAME, {
  concurrency: IMPORT_WORKER_CONCURRENCY,
})
export class ImportProcessor extends WorkerHost {
  constructor(
    private readonly importProcessingService: ImportProcessingService,
  ) {
    super();
  }

  /** Redis kuyruğundan gelen aktarım işini çalıştırır. */
  async process(job: Job<ImportQueueData>): Promise<void> {
    if (job.name !== IMPORT_JOB_NAME) {
      throw new Error('Unsupported import job');
    }

    await this.importProcessingService.processImport(job.data.importJobId);
  }
}
