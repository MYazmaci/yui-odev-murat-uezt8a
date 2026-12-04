import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

import { CustomerValidationResult } from '../interfaces/customer-validation-result.interface';
import { BatchResult } from '../interfaces/batch-result.interface';

import { CSV_BATCH_SIZE, CSV_MAX_RECORDS } from '../constants/csv.constants';

import { withTransactionRetry } from '../../database/utils/transaction-retry.util';

type ValidCustomer = Extract<CustomerValidationResult, { valid: true }>;

interface BatchError {
  rowNumber: number;
  errorType: 'validation' | 'duplicate';
  errorReason: string;
}

interface ImportJobState {
  status: string;
  processed_rows: number;
  success_rows: number;
  error_rows: number;
  duplicate_rows: number;
}

@Injectable()
export class CustomerBatchService {
  constructor(private readonly dataSource: DataSource) {}

  /** Batch işlemini geçici transaction hatalarına karşı yeniden dener. */
  async processBatch(
    importJobId: string,
    records: CustomerValidationResult[],
  ): Promise<BatchResult> {
    return withTransactionRetry(() =>
      this.processBatchOnce(importJobId, records),
    );
  }

  /** Müşterileri, hataları ve sayaçları tek transaction içinde kaydeder. */
  private async processBatchOnce(
    importJobId: string,
    records: CustomerValidationResult[],
  ): Promise<BatchResult> {
    this.validateBatch(records);

    return this.dataSource.transaction(async (manager) => {
      // Aynı aktarımın eş zamanlı güncellenmesini engeller.
      const jobs: ImportJobState[] = await manager.query(
        `
            SELECT
              status,
              processed_rows,
              success_rows,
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

      if (job.status !== 'processing') {
        throw new Error('Import job is not processing');
      }

      const firstRow = records[0].rowNumber;

      const lastRow = records[records.length - 1].rowNumber;

      const lastProcessedRow = job.processed_rows + 1;

      // Daha önce commit edilen batch'i tekrar işlemez.
      if (lastRow <= lastProcessedRow) {
        return {
          applied: false,
          processedRows: job.processed_rows,
          successRows: job.success_rows,
          errorRows: job.error_rows,
          duplicateRows: job.duplicate_rows,
        };
      }

      // Eksik veya kısmen işlenmiş batch'leri reddeder.
      if (firstRow !== lastProcessedRow + 1) {
        throw new Error('Invalid batch checkpoint');
      }

      const validCustomers: ValidCustomer[] = [];
      const errors: BatchError[] = [];

      let validationCount = 0;
      let duplicateCount = 0;

      // Geçerli ve hatalı kayıtları birbirinden ayırır.
      for (const record of records) {
        if (record.valid) {
          validCustomers.push(record);
        } else {
          validationCount++;

          errors.push({
            rowNumber: record.rowNumber,
            errorType: 'validation',
            errorReason: record.errors.join('; '),
          });
        }
      }

      // Başarıyla eklenen müşteri satırlarını alır.
      const insertedRows = await this.insertCustomers(
        manager,
        importJobId,
        validCustomers,
      );

      // Eklenmeyen geçerli müşterileri duplicate olarak işaretler.
      for (const record of validCustomers) {
        if (!insertedRows.has(record.rowNumber)) {
          duplicateCount++;

          errors.push({
            rowNumber: record.rowNumber,
            errorType: 'duplicate',
            errorReason: 'Customer ID or National ID already exists',
          });
        }
      }

      // Hatalı kayıtları toplu olarak ekler.
      await this.insertErrors(manager, importJobId, errors);

      const result: BatchResult = {
        applied: true,

        processedRows: job.processed_rows + records.length,

        successRows: job.success_rows + insertedRows.size,

        errorRows: job.error_rows + validationCount,

        duplicateRows: job.duplicate_rows + duplicateCount,
      };

      // Aktarım sayaçlarını aynı transaction içinde günceller.
      await manager.query(
        `
          UPDATE import_jobs
          SET
            processed_rows = $2,
            success_rows = $3,
            error_rows = $4,
            duplicate_rows = $5,
            updated_at = NOW()
          WHERE id = $1
          `,
        [
          importJobId,
          result.processedRows,
          result.successRows,
          result.errorRows,
          result.duplicateRows,
        ],
      );

      return result;
    });
  }

  /** Batch boyutunu ve satır numaralarının sırasını doğrular. */
  private validateBatch(records: CustomerValidationResult[]): void {
    if (records.length === 0 || records.length > CSV_BATCH_SIZE) {
      throw new Error('Invalid batch size');
    }

    const firstRow = records[0].rowNumber;

    if (!Number.isSafeInteger(firstRow) || firstRow < 2) {
      throw new Error('Invalid source row number');
    }

    for (let index = 0; index < records.length; index++) {
      const expectedRow = firstRow + index;

      if (
        records[index].rowNumber !== expectedRow ||
        expectedRow > CSV_MAX_RECORDS + 1
      ) {
        throw new Error('Invalid batch row sequence');
      }
    }
  }

  /** Geçerli müşterileri toplu ekler ve eklenen satırları döndürür. */
  private async insertCustomers(
    manager: EntityManager,
    importJobId: string,
    records: ValidCustomer[],
  ): Promise<Set<number>> {
    if (records.length === 0) {
      return new Set<number>();
    }

    const parameters: Array<string | number | Date> = [];

    const values = records.map((record) => {
      const customer = record.customer;

      const offset = parameters.length;

      parameters.push(
        importJobId,
        record.rowNumber,
        customer.customerId,
        customer.firstName,
        customer.lastName,
        customer.nationalId,
        customer.email,
        customer.phone,
        customer.birthDate,
        customer.createdDate,
      );

      const placeholders = Array.from(
        { length: 10 },
        (_, index) => `$${offset + index + 1}`,
      );

      return `(${placeholders.join(', ')})`;
    });

    const inserted: Array<{
      source_row_number: number;
    }> = await manager.query(
      `
      INSERT INTO customers (
        import_job_id,
        source_row_number,
        customer_id,
        first_name,
        last_name,
        national_id,
        email,
        phone,
        birth_date,
        created_date
      )
      VALUES ${values.join(', ')}
      ON CONFLICT DO NOTHING
      RETURNING source_row_number
      `,
      parameters,
    );

    return new Set(inserted.map((record) => record.source_row_number));
  }

  /** Doğrulama ve duplicate hatalarını toplu olarak kaydeder. */
  private async insertErrors(
    manager: EntityManager,
    importJobId: string,
    errors: BatchError[],
  ): Promise<void> {
    if (errors.length === 0) {
      return;
    }

    const parameters: Array<string | number> = [];

    const values = errors.map((error) => {
      const offset = parameters.length;

      parameters.push(
        importJobId,
        error.rowNumber,
        error.errorType,
        error.errorReason,
      );

      const placeholders = Array.from(
        { length: 4 },
        (_, index) => `$${offset + index + 1}`,
      );

      return `(${placeholders.join(', ')})`;
    });

    await manager.query(
      `
      INSERT INTO import_errors (
        import_job_id,
        row_number,
        error_type,
        error_reason
      )
      VALUES ${values.join(', ')}
      `,
      parameters,
    );
  }
}
