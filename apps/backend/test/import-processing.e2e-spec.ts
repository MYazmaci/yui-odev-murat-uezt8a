import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';

import { randomUUID, randomInt } from 'node:crypto';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { AppModule } from '../src/app.module';

import { ImportProcessingService } from '../src/imports/services/import-processing.service';

import { CustomerBatchService } from '../src/imports/services/customer-batch.service';

import { CustomerValidationService } from '../src/imports/services/customer-validation.service';

import {
  CSV_REQUIRED_HEADERS,
  CSV_BATCH_SIZE,
} from '../src/imports/constants/csv.constants';

describe('Import Processing (integration)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let service: ImportProcessingService;
  let batchService: CustomerBatchService;
  let validationService: CustomerValidationService;
  let directory: string;

  const jobIds: string[] = [];

  const header = CSV_REQUIRED_HEADERS.join(',');

  let nationalIdSequence = randomInt(100_000_000, 900_000_000);

  /** Gerçek uygulama ve geçici dosya ortamını hazırlar. */
  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'yui-processing-test-'));

    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();

    await app.init();

    dataSource = app.get(DataSource);

    service = app.get(ImportProcessingService);

    batchService = app.get(CustomerBatchService);

    validationService = app.get(CustomerValidationService);
  }, 30_000);

  /** Yalnızca testlerin oluşturduğu veritabanı kayıtlarını temizler. */
  afterEach(async () => {
    if (!dataSource || jobIds.length === 0) {
      return;
    }

    await dataSource.transaction(async (manager) => {
      await manager.query(
        `
        DELETE FROM import_errors
        WHERE import_job_id = ANY($1::uuid[])
        `,
        [jobIds],
      );

      await manager.query(
        `
        DELETE FROM customers
        WHERE import_job_id = ANY($1::uuid[])
        `,
        [jobIds],
      );

      await manager.query(
        `
        DELETE FROM import_jobs
        WHERE id = ANY($1::uuid[])
        `,
        [jobIds],
      );
    });

    jobIds.length = 0;
  });

  /** Uygulama bağlantılarını ve geçici dosyaları temizler. */
  afterAll(async () => {
    try {
      if (app) {
        await app.close();
      }
    } finally {
      if (directory) {
        await rm(directory, {
          recursive: true,
          force: true,
        });
      }
    }
  });

  /** Test için algoritmik olarak geçerli kimlik numarası üretir. */
  function createNationalId(): string {
    const digits = String(nationalIdSequence++).split('').map(Number);

    const oddSum = [0, 2, 4, 6, 8].reduce(
      (sum, index) => sum + digits[index],
      0,
    );

    const evenSum = [1, 3, 5, 7].reduce((sum, index) => sum + digits[index], 0);

    digits.push((((oddSum * 7 - evenSum) % 10) + 10) % 10);

    digits.push(digits.reduce((sum, digit) => sum + digit, 0) % 10);

    return digits.join('');
  }

  /** Geçerli bir CSV müşteri kaydı oluşturur. */
  function createCustomerRow(): string {
    return [
      `TEST-${randomUUID()}`,
      'Test',
      'Customer',
      createNationalId(),
      'test@example.com',
      '05000000001',
      '1990-01-15',
      '2026-12-04T10:00:00Z',
    ].join(',');
  }

  /** Test için CSV dosyası ve pending aktarım kaydı oluşturur. */
  async function createJob(
    records?: string[],
    csvHeader = header,
  ): Promise<string> {
    const id = randomUUID();

    const storageKey = `${id}.csv`;

    let fileSize = 0;

    if (records !== undefined) {
      const content = [csvHeader, ...records].join('\n') + '\n';

      await writeFile(join(directory, storageKey), content, 'utf8');

      fileSize = Buffer.byteLength(content, 'utf8');
    }

    await dataSource.query(
      `
      INSERT INTO import_jobs (
        id,
        file_name,
        storage_key,
        file_size,
        status
      )
      VALUES ($1, $2, $3, $4, 'pending')
      `,
      [id, `processing-test-${id}.csv`, storageKey, fileSize],
    );

    jobIds.push(id);

    return id;
  }

  /** Aktarımın gerçek veritabanı durumunu getirir. */
  async function getJobState(importJobId: string) {
    const rows = await dataSource.query(
      `
      SELECT
        status,
        total_rows,
        processed_rows,
        success_rows,
        error_rows,
        duplicate_rows,
        started_at,
        completed_at,
        failure_reason,

        (
          SELECT COUNT(*)::int
          FROM customers
          WHERE import_job_id = $1
        ) AS customer_count,

        (
          SELECT COUNT(*)::int
          FROM import_errors
          WHERE import_job_id = $1
        ) AS error_count

      FROM import_jobs
      WHERE id = $1
      `,
      [importJobId],
    );

    return rows[0];
  }

  /** Birden fazla batch içeren CSV dosyasının tamamlanmasını doğrular. */
  it('should process a CSV across multiple batches', async () => {
    const recordCount = CSV_BATCH_SIZE + 1;

    const records = Array.from({ length: recordCount }, () =>
      createCustomerRow(),
    );

    const jobId = await createJob(records);

    await service.processImport(jobId, directory);

    expect(await getJobState(jobId)).toMatchObject({
      status: 'completed',
      total_rows: recordCount,
      processed_rows: recordCount,
      success_rows: recordCount,
      error_rows: 0,
      duplicate_rows: 0,
      customer_count: recordCount,
      error_count: 0,
      failure_reason: null,
      started_at: expect.any(Date),
      completed_at: expect.any(Date),
    });
  });

  /** Geçerli, duplicate ve hatalı kayıtların birlikte işlenmesini doğrular. */
  it('should partially complete a CSV with invalid and duplicate rows', async () => {
    const first = createCustomerRow();

    const invalid = createCustomerRow().replace(
      'test@example.com',
      'invalid-email',
    );

    const jobId = await createJob([first, first, invalid]);

    await service.processImport(jobId, directory);

    expect(await getJobState(jobId)).toMatchObject({
      status: 'partially_completed',
      total_rows: 3,
      processed_rows: 3,
      success_rows: 1,
      error_rows: 1,
      duplicate_rows: 1,
      customer_count: 1,
      error_count: 2,
    });

    const errors = await dataSource.query(
      `
      SELECT
        row_number,
        error_type,
        error_reason
      FROM import_errors
      WHERE import_job_id = $1
      ORDER BY row_number
      `,
      [jobId],
    );

    expect(errors).toEqual([
      {
        row_number: 3,
        error_type: 'duplicate',
        error_reason: 'Customer ID or National ID already exists',
      },
      {
        row_number: 4,
        error_type: 'validation',
        error_reason: 'Invalid Email',
      },
    ]);
  });

  /** Yalnızca başlık içeren CSV dosyasının işlenmesini doğrular. */
  it('should complete a header-only CSV', async () => {
    const jobId = await createJob([]);

    await service.processImport(jobId, directory);

    expect(await getJobState(jobId)).toMatchObject({
      status: 'completed',
      total_rows: 0,
      processed_rows: 0,
      success_rows: 0,
      error_rows: 0,
      duplicate_rows: 0,
      customer_count: 0,
      error_count: 0,
    });
  });

  /** Fiziksel dosya bulunamadığında aktarımın başarısız olmasını doğrular. */
  it('should fail when the CSV file is missing', async () => {
    const jobId = await createJob();

    await expect(service.processImport(jobId, directory)).rejects.toThrow(
      'CSV processing failed',
    );

    expect(await getJobState(jobId)).toMatchObject({
      status: 'failed',
      processed_rows: 0,
      customer_count: 0,
      error_count: 0,
      failure_reason: 'CSV processing failed',
      completed_at: expect.any(Date),
    });
  });

  /** Önceden commit edilmiş kayıtlardan sonra işlemeye devam edildiğini doğrular. */
  it('should resume processing from the committed checkpoint', async () => {
    const records = [
      createCustomerRow(),
      createCustomerRow(),
      createCustomerRow(),
    ];

    const jobId = await createJob(records);

    // Kesinti öncesindeki processing durumunu simüle eder.
    await dataSource.query(
      `
      UPDATE import_jobs
      SET
        status = 'processing',
        started_at = NOW()
      WHERE id = $1
      `,
      [jobId],
    );

    // İlk müşterinin daha önce commit edildiğini simüle eder.
    const firstRecord = validationService.validate({
      rowNumber: 2,
      fields: records[0].split(','),
    });

    expect(firstRecord.valid).toBe(true);

    await batchService.processBatch(jobId, [firstRecord]);

    expect(await getJobState(jobId)).toMatchObject({
      status: 'processing',
      processed_rows: 1,
      success_rows: 1,
      customer_count: 1,
    });

    // İşleme motorunu yeniden çalıştırır.
    await service.processImport(jobId, directory);

    expect(await getJobState(jobId)).toMatchObject({
      status: 'completed',
      total_rows: 3,
      processed_rows: 3,
      success_rows: 3,
      duplicate_rows: 0,
      error_rows: 0,
      customer_count: 3,
      error_count: 0,
    });
  });

  /** Tamamlanmış bir aktarımın yeniden işlenmediğini doğrular. */
  it('should skip an already completed import', async () => {
    const jobId = await createJob([createCustomerRow(), createCustomerRow()]);

    await service.processImport(jobId, directory);

    const firstState = await getJobState(jobId);

    expect(firstState.status).toBe('completed');

    await service.processImport(jobId, directory);

    const replayState = await getJobState(jobId);

    expect(replayState).toEqual(firstState);

    expect(replayState.customer_count).toBe(2);
  });

  /** Geçersiz CSV başlığının dosya seviyesinde hata oluşturmasını doğrular. */
  it('should fail when CSV headers are invalid', async () => {
    const jobId = await createJob([createCustomerRow()], 'ID,Name,Email');

    await expect(service.processImport(jobId, directory)).rejects.toThrow(
      'CSV processing failed',
    );

    expect(await getJobState(jobId)).toMatchObject({
      status: 'failed',
      processed_rows: 0,
      customer_count: 0,
      error_count: 0,
      failure_reason: 'CSV processing failed',
    });
  });
});
