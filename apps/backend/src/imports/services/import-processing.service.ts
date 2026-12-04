import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { resolve } from 'node:path';

import { CsvReaderService } from './csv-reader.service';
import { CustomerValidationService } from './customer-validation.service';
import { CustomerBatchService } from './customer-batch.service';

import { CustomerValidationResult } from '../interfaces/customer-validation-result.interface';

import { CSV_BATCH_SIZE } from '../constants/csv.constants';
import { UPLOAD_DIRECTORY } from '../config/upload.config';

interface ProcessingJob {
  status: string;
  storage_key: string;
  processed_rows: number;
  error_rows: number;
  duplicate_rows: number;
}

@Injectable()
export class ImportProcessingService {
  private readonly logger = new Logger(ImportProcessingService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly csvReaderService: CsvReaderService,
    private readonly customerValidationService: CustomerValidationService,
    private readonly customerBatchService: CustomerBatchService,
  ) {}

  /** CSV dosyasını okuyarak doğrulama ve batch işlemlerini yönetir. */
  async processImport(
    importJobId: string,
    uploadDirectory = UPLOAD_DIRECTORY,
  ): Promise<void> {
    const job = await this.startImport(importJobId);

    // Daha önce tamamlanan dosyayı yeniden işlemez.
    if (!job) {
      return;
    }

    try {
      const filePath = this.resolveFilePath(job.storage_key, uploadDirectory);

      const checkpoint = job.processed_rows;

      let totalRows = 0;

      let batch: CustomerValidationResult[] = [];

      // CSV kayıtlarını stream üzerinden sırayla okur.
      for await (const record of this.csvReaderService.read(filePath)) {
        totalRows++;

        // Daha önce commit edilen kayıtları atlar.
        if (totalRows <= checkpoint) {
          continue;
        }

        const result = this.customerValidationService.validate(record);

        batch.push(result);

        // Batch kapasitesine ulaşıldığında veritabanına yazar.
        if (batch.length >= CSV_BATCH_SIZE) {
          await this.customerBatchService.processBatch(importJobId, batch);

          batch = [];
        }
      }

      // Son batch içerisinde kalan kayıtları işler.
      if (batch.length > 0) {
        await this.customerBatchService.processBatch(importJobId, batch);
      }

      // Toplam kayıt sayısını ve final durumunu günceller.
      await this.completeImport(importJobId, totalRows);

      this.logger.log(`Import completed: ${importJobId}`);
    } catch {
      // Müşteri verilerini loglamadan dosya hatasını kaydeder.
      this.logger.error(`Import processing failed: ${importJobId}`);

      await this.failImport(importJobId);

      throw new Error('CSV processing failed');
    }
  }

  /** Aktarım kaydını kilitleyerek işleme durumuna geçirir. */
  private async startImport(
    importJobId: string,
  ): Promise<ProcessingJob | null> {
    return this.dataSource.transaction(async (manager) => {
      const jobs: ProcessingJob[] = await manager.query(
        `
            SELECT
              status,
              storage_key,
              processed_rows,
              error_rows,
              duplicate_rows
            FROM import_jobs
            WHERE id = $1
            FOR UPDATE
            `,
        [importJobId],
      );

      const job = jobs[0];

      if (!job) {
        throw new Error('Import job not found');
      }

      if (job.status === 'completed' || job.status === 'partially_completed') {
        return null;
      }

      if (job.status !== 'pending' && job.status !== 'processing') {
        throw new Error('Import job cannot be processed');
      }

      await manager.query(
        `
          UPDATE import_jobs
          SET
            status = 'processing',
            started_at = COALESCE(started_at, NOW()),
            updated_at = NOW()
          WHERE id = $1
          `,
        [importJobId],
      );

      return job;
    });
  }

  /** Dosyanın yalnızca belirlenen upload dizininden okunmasını sağlar. */
  private resolveFilePath(storageKey: string, uploadDirectory: string): string {
    const isValidStorageKey =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.csv$/i.test(
        storageKey,
      );

    if (!isValidStorageKey) {
      throw new Error('Invalid storage key');
    }

    return resolve(uploadDirectory, storageKey);
  }

  /** Sayaçları doğrulayarak aktarımın final durumunu belirler. */
  private async completeImport(
    importJobId: string,
    totalRows: number,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const jobs: ProcessingJob[] = await manager.query(
        `
            SELECT
              status,
              storage_key,
              processed_rows,
              error_rows,
              duplicate_rows
            FROM import_jobs
            WHERE id = $1
            FOR UPDATE
            `,
        [importJobId],
      );

      const job = jobs[0];

      if (!job) {
        throw new Error('Import job not found');
      }

      if (job.status === 'completed' || job.status === 'partially_completed') {
        return;
      }

      if (job.status !== 'processing' || job.processed_rows !== totalRows) {
        throw new Error('Import counters mismatch');
      }

      const hasErrors = job.error_rows > 0 || job.duplicate_rows > 0;

      const status = hasErrors ? 'partially_completed' : 'completed';

      await manager.query(
        `
          UPDATE import_jobs
          SET
            status = $2,
            total_rows = $3,
            completed_at = NOW(),
            updated_at = NOW(),
            failure_reason = NULL
          WHERE id = $1
          `,
        [importJobId, status, totalRows],
      );
    });
  }

  /** Başarısız aktarımı güvenli bir hata mesajıyla günceller. */
  private async failImport(importJobId: string): Promise<void> {
    await this.dataSource.query(
      `
      UPDATE import_jobs
      SET
        status = 'failed',
        failure_reason = 'CSV processing failed',
        completed_at = NOW(),
        updated_at = NOW()
      WHERE id = $1
        AND status = 'processing'
      `,
      [importJobId],
    );
  }
}
