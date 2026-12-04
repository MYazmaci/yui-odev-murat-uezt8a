import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { randomUUID, randomInt } from 'node:crypto';

import { AppModule } from '../src/app.module';

import { CustomerBatchService } from '../src/imports/services/customer-batch.service';

import { CustomerValidationResult } from '../src/imports/interfaces/customer-validation-result.interface';

type ValidCustomer = Extract<CustomerValidationResult, { valid: true }>;

describe('Customer Batch (integration)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let service: CustomerBatchService;

  const jobIds: string[] = [];
  const nationalIds = new Set<string>();

  /** Gerçek uygulamayı ve veritabanı bağlantısını hazırlar. */
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();

    await app.init();

    dataSource = app.get(DataSource);
    service = app.get(CustomerBatchService);
  }, 30_000);

  /** Yalnızca bu testlerin oluşturduğu kayıtları temizler. */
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
    nationalIds.clear();
  });

  /** Test tamamlandığında uygulama bağlantılarını kapatır. */
  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  /** Test için bağımsız bir aktarım kaydı oluşturur. */
  async function createJob(
    totalRows: number | null = null,
    status = 'processing',
  ): Promise<string> {
    const id = randomUUID();

    await dataSource.query(
      `
      INSERT INTO import_jobs (
        id,
        file_name,
        storage_key,
        file_size,
        status,
        total_rows
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      `,
      [id, `batch-test-${id}.csv`, `${id}.csv`, '100', status, totalRows],
    );

    jobIds.push(id);

    return id;
  }

  /** Test için algoritmik olarak geçerli bir kimlik numarası üretir. */
  function createNationalId(): string {
    while (true) {
      const digits = String(randomInt(100_000_000, 1_000_000_000))
        .split('')
        .map(Number);

      const oddSum = [0, 2, 4, 6, 8].reduce(
        (sum, index) => sum + digits[index],
        0,
      );

      const evenSum = [1, 3, 5, 7].reduce(
        (sum, index) => sum + digits[index],
        0,
      );

      const tenthDigit = (((oddSum * 7 - evenSum) % 10) + 10) % 10;

      digits.push(tenthDigit);

      const eleventhDigit = digits.reduce((sum, digit) => sum + digit, 0) % 10;

      digits.push(eleventhDigit);

      const nationalId = digits.join('');

      if (!nationalIds.has(nationalId)) {
        nationalIds.add(nationalId);

        return nationalId;
      }
    }
  }

  /** Test için geçerli bir müşteri kaydı oluşturur. */
  function createCustomer(
    rowNumber: number,
    customerId = `TEST-${randomUUID()}`,
    nationalId = createNationalId(),
  ): ValidCustomer {
    return {
      valid: true,
      rowNumber,
      customer: {
        customerId,
        firstName: 'Test',
        lastName: 'Customer',
        nationalId,
        email: 'test@example.com',
        phone: '05000000001',
        birthDate: '1990-01-15',
        createdDate: new Date('2026-12-04T10:00:00Z'),
      },
    };
  }

  /** Test için doğrulama hatası içeren kayıt oluşturur. */
  function createInvalidRecord(rowNumber: number): CustomerValidationResult {
    return {
      valid: false,
      rowNumber,
      errors: ['Invalid Email'],
    };
  }

  /** Veritabanındaki gerçek kayıt ve sayaç değerlerini getirir. */
  async function getJobState(importJobId: string) {
    const rows = await dataSource.query(
      `
      SELECT
        processed_rows,
        success_rows,
        error_rows,
        duplicate_rows,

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

  /** Başarılı müşteri ve hata kayıtlarının birlikte yazılmasını doğrular. */
  it('should insert customers and update counters', async () => {
    const jobId = await createJob();

    const result = await service.processBatch(jobId, [
      createCustomer(2),
      createCustomer(3),
      createInvalidRecord(4),
    ]);

    expect(result).toEqual({
      applied: true,
      processedRows: 3,
      successRows: 2,
      errorRows: 1,
      duplicateRows: 0,
    });

    expect(await getJobState(jobId)).toEqual({
      processed_rows: 3,
      success_rows: 2,
      error_rows: 1,
      duplicate_rows: 0,
      customer_count: 2,
      error_count: 1,
    });
  });

  /** Aynı batch içerisindeki iki farklı benzersizlik kuralını doğrular. */
  it('should detect duplicates within a batch', async () => {
    const jobId = await createJob();

    const first = createCustomer(2);

    const duplicateCustomerId = createCustomer(3, first.customer.customerId);

    const duplicateNationalId = createCustomer(
      4,
      `TEST-${randomUUID()}`,
      first.customer.nationalId,
    );

    const result = await service.processBatch(jobId, [
      first,
      duplicateCustomerId,
      duplicateNationalId,
    ]);

    expect(result).toMatchObject({
      processedRows: 3,
      successRows: 1,
      errorRows: 0,
      duplicateRows: 2,
    });

    const errors = await dataSource.query(
      `
      SELECT row_number, error_type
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
      },
      {
        row_number: 4,
        error_type: 'duplicate',
      },
    ]);
  });

  /** Farklı batch ve dosyalardaki tekrarları doğrular. */
  it('should detect duplicates across batches and jobs', async () => {
    const firstJobId = await createJob();
    const secondJobId = await createJob();

    const first = createCustomer(2);

    await service.processBatch(firstJobId, [first]);

    const nextBatch = await service.processBatch(firstJobId, [
      createCustomer(3, first.customer.customerId),
    ]);

    expect(nextBatch).toMatchObject({
      processedRows: 2,
      successRows: 1,
      duplicateRows: 1,
    });

    const secondResult = await service.processBatch(secondJobId, [
      createCustomer(2, `TEST-${randomUUID()}`, first.customer.nationalId),
    ]);

    expect(secondResult).toMatchObject({
      processedRows: 1,
      successRows: 0,
      duplicateRows: 1,
    });
  });

  /** İki farklı aktarımın aynı müşteriyi eş zamanlı kaydetmesini test eder. */
  it('should prevent duplicates during concurrent inserts', async () => {
    const firstJobId = await createJob();
    const secondJobId = await createJob();

    const first = createCustomer(2);

    const second = createCustomer(
      2,
      `TEST-${randomUUID()}`,
      first.customer.nationalId,
    );

    const results = await Promise.allSettled([
      service.processBatch(firstJobId, [first]),
      service.processBatch(secondJobId, [second]),
    ]);

    const fulfilled = results
      .filter((result) => result.status === 'fulfilled')
      .map((result) => result.value);

    expect(fulfilled).toHaveLength(2);

    const successCount = fulfilled.reduce(
      (sum, result) => sum + result.successRows,
      0,
    );

    const duplicateCount = fulfilled.reduce(
      (sum, result) => sum + result.duplicateRows,
      0,
    );

    expect(successCount).toBe(1);
    expect(duplicateCount).toBe(1);

    const firstState = await getJobState(firstJobId);
    const secondState = await getJobState(secondJobId);

    expect(firstState.customer_count + secondState.customer_count).toBe(1);

    expect(firstState.error_count + secondState.error_count).toBe(1);
  });

  /** Daha önce işlenen batch'in tekrar yazılmadığını doğrular. */
  it('should skip an already committed batch', async () => {
    const jobId = await createJob();

    const records = [createCustomer(2), createInvalidRecord(3)];

    const firstResult = await service.processBatch(jobId, records);

    const replayResult = await service.processBatch(jobId, records);

    expect(firstResult.applied).toBe(true);
    expect(replayResult.applied).toBe(false);

    expect(replayResult).toEqual({
      applied: false,
      processedRows: 2,
      successRows: 1,
      errorRows: 1,
      duplicateRows: 0,
    });

    expect(await getJobState(jobId)).toEqual({
      processed_rows: 2,
      success_rows: 1,
      error_rows: 1,
      duplicate_rows: 0,
      customer_count: 1,
      error_count: 1,
    });
  });

  /** Arada eksik satırlar bulunan batch'i reddeder. */
  it('should reject an invalid checkpoint', async () => {
    const jobId = await createJob();

    await expect(
      service.processBatch(jobId, [createCustomer(5)]),
    ).rejects.toThrow('Invalid batch checkpoint');

    expect(await getJobState(jobId)).toMatchObject({
      processed_rows: 0,
      customer_count: 0,
      error_count: 0,
    });
  });

  /** Sayaç hatasında bütün batch'in geri alındığını doğrular. */
  it('should rollback the entire batch on failure', async () => {
    // Bu job en fazla bir kayıt işleyebilir.
    const jobId = await createJob(1);

    // İki kayıt göndererek CHECK constraint hatası oluşturur.
    await expect(
      service.processBatch(jobId, [createCustomer(2), createInvalidRecord(3)]),
    ).rejects.toMatchObject({
      driverError: {
        code: '23514',
      },
    });

    // Müşteri, hata kayıtları ve sayaçlar geri alınmalıdır.
    expect(await getJobState(jobId)).toEqual({
      processed_rows: 0,
      success_rows: 0,
      error_rows: 0,
      duplicate_rows: 0,
      customer_count: 0,
      error_count: 0,
    });
  });

  /** Processing durumunda olmayan job'ların işlenmesini engeller. */
  it('should reject jobs that are not processing', async () => {
    const jobId = await createJob(null, 'pending');

    await expect(
      service.processBatch(jobId, [createCustomer(2)]),
    ).rejects.toThrow('Import job is not processing');

    expect(await getJobState(jobId)).toMatchObject({
      processed_rows: 0,
      customer_count: 0,
      error_count: 0,
    });
  });
});
