import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';

import { DataSource } from 'typeorm';

import { ImportQueueService } from './import-queue.service';

interface PendingImport {
  id: string;
  status: 'pending' | 'processing';
}

@Injectable()
export class ImportDispatcherService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private lastCheckedId: string | null = null;
  private readonly logger = new Logger(ImportDispatcherService.name);

  private readonly intervalMs = 2000;
  private readonly dispatchLimit = 100;

  private timer?: NodeJS.Timeout;
  private activeTask?: Promise<void>;

  private stopped = false;

  constructor(
    private readonly dataSource: DataSource,
    private readonly importQueueService: ImportQueueService,
  ) {}

  /** Uygulama başladığında bekleyen aktarım kayıtlarını kontrol eder. */
  onApplicationBootstrap(): void {
    this.stopped = false;
    this.scheduleNext(0);
  }

  /** Uygulama kapanırken yeni kontrol işlemlerini durdurur. */
  async onModuleDestroy(): Promise<void> {
    this.stopped = true;

    if (this.timer) {
      clearTimeout(this.timer);
    }

    await this.activeTask;
  }

  /** Bir sonraki kuyruk kontrolünü planlar. */
  private scheduleNext(delay = this.intervalMs): void {
    if (this.stopped) {
      return;
    }

    this.timer = setTimeout(() => {
      this.activeTask = this.dispatchPending()
        .catch(() => {
          this.logger.warn('Pending import dispatch failed');
        })
        .finally(() => {
          this.activeTask = undefined;
          this.scheduleNext();
        });
    }, delay);
  }

  /** Bekleyen aktarım kayıtlarını Redis kuyruğuna gönderir. */
  /** Bekleyen ve işlenen aktarım kayıtlarının kuyruk durumunu kontrol eder. */
  private async dispatchPending(): Promise<void> {
    const jobs: PendingImport[] = await this.dataSource.query(
      `
      SELECT id, status
      FROM import_jobs
      WHERE status IN ('pending', 'processing')
        AND ($1::uuid IS NULL OR id > $1::uuid)
      ORDER BY id ASC
      LIMIT $2
      `,
      [this.lastCheckedId, this.dispatchLimit],
    );

    for (const job of jobs) {
      if (this.stopped) {
        return;
      }

      await this.reconcileImport(job);

      this.lastCheckedId = job.id;
    }

    // Tarama tamamlandığında başlangıç noktasına döner.
    if (jobs.length < this.dispatchLimit) {
      this.lastCheckedId = null;
    }
  }

  /** PostgreSQL ve BullMQ arasındaki aktarım durumlarını karşılaştırır. */
  private async reconcileImport(job: PendingImport): Promise<void> {
    const queueState = await this.importQueueService.getImportState(job.id);

    // Henüz kuyruğa gönderilmemiş aktarımı başlatır.
    if (queueState === 'unknown' && job.status === 'pending') {
      await this.importQueueService.enqueueIfMissing(job.id);

      return;
    }

    // Kuyrukta kalıcı olarak başarısız olmuş işleri günceller.
    if (queueState === 'failed') {
      await this.markFailed(job.id, 'Background job failed');

      return;
    }

    // Kuyruk tamamlandığı halde veritabanı tamamlanmamışsa
    // tutarsız aktarımı başarısız olarak işaretler.
    if (queueState === 'completed') {
      await this.markFailed(job.id, 'Import state inconsistency');
    }
  }

  /** Tamamlanmamış aktarımı başarısız olarak işaretler. */
  private async markFailed(importJobId: string, reason: string): Promise<void> {
    await this.dataSource.query(
      `
    UPDATE import_jobs
    SET
      status = 'failed',
      failure_reason = $2,
      completed_at = NOW(),
      updated_at = NOW()
    WHERE id = $1
      AND status IN ('pending', 'processing')
    `,
      [importJobId, reason],
    );
  }
}
