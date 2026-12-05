import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { randomUUID, randomInt } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'csv-parse/sync';

import { RuntimeModule } from '../src/runtime.module';
import { configureHttpSecurity } from '../src/common/config/http-security.config';
import { CSV_REQUIRED_HEADERS } from '../src/imports/constants/csv.constants';
import { UPLOAD_DIRECTORY } from '../src/imports/config/upload.config';

interface ImportResult {
  id: string;
  status: string;
  totalRows: number | null;
  processedRows: number;
  successRows: number;
  errorRows: number;
  duplicateRows: number;
  failureReason: string | null;
  progress: {
    percentage: number | null;
  };
}

describe('Runtime Integration', () => {
  jest.setTimeout(60_000);

  let app: INestApplication;
  let dataSource: DataSource;
  let baseUrl: string;

  const jobIds: string[] = [];

  const prefix = randomUUID();

  const nationalIdBase = randomInt(100_000_000, 999_998_000);

  /** Testlerin yalnızca izole altyapıda çalışmasını sağlar. */
  beforeAll(async () => {
    if (
      process.env.DB_HOST !== '127.0.0.1' ||
      process.env.DB_NAME !== 'yui_runtime_test' ||
      process.env.DB_PORT !== '55432' ||
      process.env.REDIS_HOST !== '127.0.0.1' ||
      process.env.REDIS_PORT !== '56379'
    ) {
      throw new Error('Runtime tests require isolated test infrastructure');
    }

    const moduleRef = await Test.createTestingModule({
      imports: [RuntimeModule],
    }).compile();

    app = moduleRef.createNestApplication();

    configureHttpSecurity(app);

    await app.listen(0, '127.0.0.1');

    baseUrl = await app.getUrl();
    dataSource = app.get(DataSource);
  });

  /** Testlere ait dosyaları ve uygulama kaynaklarını temizler. */
  afterAll(async () => {
    try {
      if (dataSource?.isInitialized && jobIds.length > 0) {
        const files = await dataSource.query(
          `
          SELECT storage_key
          FROM import_jobs
          WHERE id = ANY($1::uuid[])
            AND status IN (
              'completed',
              'partially_completed',
              'failed'
            )
          `,
          [jobIds],
        );

        for (const file of files) {
          if (/^[0-9a-f-]{36}\.csv$/i.test(file.storage_key)) {
            try {
              await unlink(join(UPLOAD_DIRECTORY, file.storage_key));
            } catch (error) {
              if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
                throw error;
              }
            }
          }
        }
      }
    } finally {
      if (app) {
        await app.close();
      }
    }
  });

  /** Matematiksel olarak geçerli sentetik kimlik numarası üretir. */
  function generateNationalId(index: number): string {
    const digits = String(nationalIdBase + index)
      .split('')
      .map(Number);

    const odd = digits[0] + digits[2] + digits[4] + digits[6] + digits[8];

    const even = digits[1] + digits[3] + digits[5] + digits[7];

    const tenth = (((odd * 7 - even) % 10) + 10) % 10;

    const eleventh =
      (digits.reduce((sum, digit) => sum + digit, 0) + tenth) % 10;

    return `${digits.join('')}${tenth}${eleventh}`;
  }

  /** Tamamen sentetik bir müşteri kaydı oluşturur. */
  function createCustomerRow(index: number, email?: string): string {
    return [
      `${prefix}-${index}`,
      'Runtime',
      'Test',
      generateNationalId(index),
      email ?? `runtime-${prefix}-${index}@example.com`,
      '+905550000000',
      '1990-01-15',
      '2026-12-04T10:00:00Z',
    ].join(',');
  }

  /** CSV başlığını ve müşteri satırlarını birleştirir. */
  function createCsv(rows: string[]): string {
    return [CSV_REQUIRED_HEADERS.join(','), ...rows].join('\n') + '\n';
  }

  /** Gerçek HTTP endpoint'ine CSV dosyası gönderir. */
  async function uploadCsv(
    fileName: string,
    content: string | Uint8Array,
  ): Promise<string> {
    const form = new FormData();

    const blob = new Blob(
      [typeof content === 'string' ? content : Uint8Array.from(content)],
      {
        type: 'text/csv',
      },
    );

    form.append('file', blob, fileName);

    const response = await fetch(`${baseUrl}/imports/upload`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(10_000),
    });

    expect(response.status).toBe(201);

    const body = await response.json();

    expect(body.id).toBeTruthy();

    jobIds.push(body.id);

    expect(body.status).toBe('pending');

    return body.id;
  }

  /** Arka plan işleminin terminal durumuna ulaşmasını bekler. */
  async function waitForJob(id: string): Promise<ImportResult> {
    const deadline = Date.now() + 30_000;

    while (Date.now() < deadline) {
      const response = await fetch(`${baseUrl}/imports/${id}`, {
        signal: AbortSignal.timeout(5000),
      });

      expect(response.status).toBe(200);

      const job = (await response.json()) as ImportResult;

      if (['completed', 'partially_completed', 'failed'].includes(job.status)) {
        return job;
      }

      await delay(1000);
    }

    throw new Error(`Import did not finish within timeout: ${id}`);
  }

  /** PostgreSQL üzerindeki müşteri ve hata sayaçlarını doğrular. */
  async function verifyDatabase(job: ImportResult): Promise<void> {
    const [counts] = await dataSource.query(
      `
      SELECT
        (
          SELECT COUNT(*)::int
          FROM customers
          WHERE import_job_id = $1
        ) AS customers,
        (
          SELECT COUNT(*)::int
          FROM import_errors
          WHERE import_job_id = $1
            AND error_type = 'validation'
        ) AS validation_errors,
        (
          SELECT COUNT(*)::int
          FROM import_errors
          WHERE import_job_id = $1
            AND error_type = 'duplicate'
        ) AS duplicate_errors
      `,
      [job.id],
    );

    expect(counts.customers).toBe(job.successRows);

    expect(counts.validation_errors).toBe(job.errorRows);

    expect(counts.duplicate_errors).toBe(job.duplicateRows);

    expect(job.processedRows).toBe(
      job.successRows + job.errorRows + job.duplicateRows,
    );
  }

  /** Gerçek worker ile çoklu batch ve karışık veri aktarımını doğrular. */
  it('should process a mixed CSV through the complete runtime pipeline', async () => {
    const rows = Array.from({ length: 500 }, (_, index) =>
      createCustomerRow(index),
    );

    // İlk müşteri tekrar eklenerek duplicate oluşturulur.
    rows.push(createCustomerRow(0));

    // Geçersiz e-posta ile validation hatası oluşturulur.
    rows.push(createCustomerRow(500, 'invalid-email'));

    const id = await uploadCsv(`runtime-mixed-${prefix}.csv`, createCsv(rows));

    const job = await waitForJob(id);

    expect(job).toMatchObject({
      status: 'partially_completed',
      totalRows: 502,
      processedRows: 502,
      successRows: 500,
      errorRows: 1,
      duplicateRows: 1,
      failureReason: null,
      progress: {
        percentage: 100,
      },
    });

    await verifyDatabase(job);

    // Aktarım özetini gerçek HTTP endpoint'inden kontrol eder.
    const summaryResponse = await fetch(`${baseUrl}/imports/${id}/summary`);

    expect(summaryResponse.status).toBe(200);

    expect(await summaryResponse.json()).toMatchObject({
      processedRows: 502,
      rejectedRows: 2,
      successRate: 99.6,
      errorRate: 0.2,
      duplicateRate: 0.2,
    });

    // Oluşturulan hata raporunu CSV olarak kontrol eder.
    const exportResponse = await fetch(
      `${baseUrl}/imports/${id}/errors/export`,
    );

    expect(exportResponse.status).toBe(200);

    const report = parse(await exportResponse.text()) as string[][];

    expect(report).toHaveLength(3);

    expect(report[1].slice(0, 2)).toEqual(['502', 'duplicate']);

    expect(report[2].slice(0, 2)).toEqual(['503', 'validation']);
  });

  /** Eşzamanlı yüklenen dosyalar arasında duplicate kontrolü yapar. */
  it('should handle concurrent imports without duplicate customers', async () => {
    const sharedCustomer = createCustomerRow(600);

    const firstCsv = createCsv([sharedCustomer, createCustomerRow(601)]);

    const secondCsv = createCsv([sharedCustomer, createCustomerRow(602)]);

    const [firstId, secondId] = await Promise.all([
      uploadCsv(`runtime-first-${prefix}.csv`, firstCsv),
      uploadCsv(`runtime-second-${prefix}.csv`, secondCsv),
    ]);

    const jobs = await Promise.all([waitForJob(firstId), waitForJob(secondId)]);

    expect(jobs.map((job) => job.status).sort()).toEqual([
      'completed',
      'partially_completed',
    ]);

    expect(jobs.reduce((sum, job) => sum + job.processedRows, 0)).toBe(4);

    expect(jobs.reduce((sum, job) => sum + job.successRows, 0)).toBe(3);

    expect(jobs.reduce((sum, job) => sum + job.duplicateRows, 0)).toBe(1);

    expect(jobs.reduce((sum, job) => sum + job.errorRows, 0)).toBe(0);

    for (const job of jobs) {
      await verifyDatabase(job);
    }

    const [shared] = await dataSource.query(
      `
      SELECT COUNT(*)::int AS count
      FROM customers
      WHERE national_id = $1
      `,
      [generateNationalId(600)],
    );

    expect(shared.count).toBe(1);
  });

  /** Geçersiz UTF-8 dosyasının worker tarafından reddedilmesini doğrular. */
  it('should fail an import containing invalid UTF-8', async () => {
    const header = Buffer.from(`${CSV_REQUIRED_HEADERS.join(',')}\n`);

    const invalidContent = Buffer.from([0xff, 0xfe, 0x0a]);

    const id = await uploadCsv(
      `runtime-invalid-${prefix}.csv`,
      Buffer.concat([header, invalidContent]),
    );

    const job = await waitForJob(id);

    expect(job).toMatchObject({
      status: 'failed',
      processedRows: 0,
      successRows: 0,
      errorRows: 0,
      duplicateRows: 0,
      failureReason: expect.any(String),
    });

    await verifyDatabase(job);
  });
});
