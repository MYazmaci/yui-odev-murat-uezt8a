import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { parse } from 'csv-parse/sync';

import { AppModule } from '../src/app.module';
import { ImportReportService } from '../src/imports/services/import-report.service';

describe('Import Reporting (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let baseUrl: string;

  const mixedJobId = randomUUID();
  const emptyJobId = randomUUID();
  const activeJobId = randomUUID();

  const jobIds = [mixedJobId, emptyJobId, activeJobId];

  /** Test uygulamasını ve sentetik verileri hazırlar. */
  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();

    await app.listen(0, '127.0.0.1');

    baseUrl = await app.getUrl();
    dataSource = app.get(DataSource);

    await dataSource.transaction(async (manager) => {
      // 501 hata kaydı bulunan tamamlanmış aktarım.
      await manager.query(
        `
        INSERT INTO import_jobs (
          id,
          file_name,
          storage_key,
          file_size,
          status,
          total_rows,
          processed_rows,
          success_rows,
          error_rows,
          duplicate_rows,
          started_at,
          completed_at
        )
        VALUES (
          $1, 'report-test-mixed.csv', $2, 1000,
          'partially_completed',
          501, 501, 0, 500, 1,
          NOW(), NOW()
        )
        `,
        [mixedJobId, `${mixedJobId}.csv`],
      );

      // Hata kaydı olmayan tamamlanmış aktarım.
      await manager.query(
        `
        INSERT INTO import_jobs (
          id,
          file_name,
          storage_key,
          file_size,
          status,
          total_rows,
          processed_rows,
          success_rows,
          error_rows,
          duplicate_rows,
          started_at,
          completed_at
        )
        VALUES (
          $1, 'report-test-empty.csv', $2, 100,
          'completed',
          0, 0, 0, 0, 0,
          NOW(), NOW()
        )
        `,
        [emptyJobId, `${emptyJobId}.csv`],
      );

      // Export sınırını doğrulamak için aktif aktarım.
      await manager.query(
        `
        INSERT INTO import_jobs (
          id,
          file_name,
          storage_key,
          file_size,
          status,
          total_rows,
          processed_rows,
          success_rows,
          error_rows,
          duplicate_rows,
          started_at
        )
        VALUES (
          $1, 'report-test-active.csv', $2, 1000,
          'processing',
          NULL, 1, 0, 1, 0,
          NOW()
        )
        `,
        [activeJobId, `${activeJobId}.csv`],
      );

      // 500 adet validation hatası oluşturur.
      await manager.query(
        `
        INSERT INTO import_errors (
          import_job_id,
          row_number,
          error_type,
          error_reason,
          raw_data
        )
        SELECT
          $1,
          row_number,
          'validation',
          'Invalid email, "test"',
          $2::jsonb
        FROM generate_series(2, 501) AS row_number
        `,
        [
          mixedJobId,
          JSON.stringify({
            email: 'private-fixture@example.invalid',
          }),
        ],
      );

      // İkinci export batch'ine geçilmesini sağlar.
      await manager.query(
        `
        INSERT INTO import_errors (
          import_job_id,
          row_number,
          error_type,
          error_reason
        )
        VALUES (
          $1,
          502,
          'duplicate',
          'Customer ID or National ID already exists'
        )
        `,
        [mixedJobId],
      );

      await manager.query(
        `
        INSERT INTO import_errors (
          import_job_id,
          row_number,
          error_type,
          error_reason
        )
        VALUES (
          $1,
          2,
          'validation',
          'Invalid email'
        )
        `,
        [activeJobId],
      );
    });
  });

  /** Yalnızca bu testlere ait kayıtları temizler. */
  afterAll(async () => {
    try {
      if (dataSource?.isInitialized) {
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
            DELETE FROM import_jobs
            WHERE id = ANY($1::uuid[])
            `,
            [jobIds],
          );
        });
      }
    } finally {
      if (app) {
        await app.close();
      }
    }
  });

  /** Hata kayıtlarının doğru sıralandığını ve sayfalandığını doğrular. */
  it('should return paginated errors', async () => {
    const response = await fetch(
      `${baseUrl}/imports/${mixedJobId}/errors?page=2&limit=2`,
    );

    expect(response.status).toBe(200);

    const body = await response.json();

    expect(body).toMatchObject({
      items: [
        {
          rowNumber: 4,
          errorType: 'validation',
        },
        {
          rowNumber: 5,
          errorType: 'validation',
        },
      ],
      pagination: {
        page: 2,
        limit: 2,
        total: 501,
        totalPages: 251,
      },
    });

    expect(JSON.stringify(body)).not.toContain('rawData');

    expect(JSON.stringify(body)).not.toContain(
      'private-fixture@example.invalid',
    );
  });

  /** Hata türüne göre filtrelemeyi doğrular. */
  it('should filter errors by type', async () => {
    const response = await fetch(
      `${baseUrl}/imports/${mixedJobId}/errors?errorType=duplicate`,
    );

    expect(response.status).toBe(200);

    expect(await response.json()).toMatchObject({
      items: [
        {
          rowNumber: 502,
          errorType: 'duplicate',
        },
      ],
      pagination: {
        total: 1,
        totalPages: 1,
      },
    });
  });

  /** Hatasız aktarımlarda boş liste döndüğünü doğrular. */
  it('should return an empty error list', async () => {
    const response = await fetch(`${baseUrl}/imports/${emptyJobId}/errors`);

    expect(response.status).toBe(200);

    expect(await response.json()).toEqual({
      items: [],
      pagination: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
      },
    });
  });

  /** Özet raporundaki sayaçları ve oranları doğrular. */
  it('should return correct summary statistics', async () => {
    const response = await fetch(`${baseUrl}/imports/${mixedJobId}/summary`);

    expect(response.status).toBe(200);

    expect(await response.json()).toMatchObject({
      status: 'partially_completed',
      totalRows: 501,
      processedRows: 501,
      successRows: 0,
      errorRows: 500,
      duplicateRows: 1,
      rejectedRows: 501,
      successRate: 0,
      errorRate: 99.8,
      duplicateRate: 0.2,
      progress: {
        percentage: 100,
      },
    });
  });

  /** Boş dosyalarda sıfıra bölme hatasını kontrol eder. */
  it('should return zero rates for empty imports', async () => {
    const response = await fetch(`${baseUrl}/imports/${emptyJobId}/summary`);

    expect(response.status).toBe(200);

    expect(await response.json()).toMatchObject({
      totalRows: 0,
      processedRows: 0,
      rejectedRows: 0,
      successRate: 0,
      errorRate: 0,
      duplicateRate: 0,
      progress: {
        percentage: 100,
      },
    });
  });

  /** Birden fazla batch içeren CSV export işlemini doğrular. */
  it('should export all errors across multiple batches', async () => {
    const response = await fetch(
      `${baseUrl}/imports/${mixedJobId}/errors/export`,
    );

    expect(response.status).toBe(200);

    expect(response.headers.get('content-type')).toContain('text/csv');

    expect(response.headers.get('content-disposition')).toContain(
      `import-${mixedJobId}-errors.csv`,
    );

    const csv = await response.text();

    const rows = parse(csv) as string[][];

    // Başlık dahil 502 satır.
    expect(rows).toHaveLength(502);

    expect(rows[0]).toEqual([
      'Row Number',
      'Error Type',
      'Error Reason',
      'Created At',
    ]);

    // Eksik veya tekrarlanan satır olmadığını doğrular.
    expect(rows.slice(1).map((row) => Number(row[0]))).toEqual(
      Array.from({ length: 501 }, (_, i) => i + 2),
    );

    expect(rows[1][2]).toBe('Invalid email, "test"');

    expect(rows[501][1]).toBe('duplicate');

    expect(csv).not.toContain('private-fixture@example.invalid');
  });

  /** Filtrelenmiş CSV raporunun doğruluğunu kontrol eder. */
  it('should export filtered errors', async () => {
    const response = await fetch(
      `${baseUrl}/imports/${mixedJobId}/errors/export?errorType=duplicate`,
    );

    expect(response.status).toBe(200);

    const rows = parse(await response.text()) as string[][];

    expect(rows).toHaveLength(2);
    expect(rows[1][0]).toBe('502');
    expect(rows[1][1]).toBe('duplicate');
  });

  /** Hatasız dosyalarda yalnızca CSV başlığının döndüğünü doğrular. */
  it('should export an empty report with headers', async () => {
    const response = await fetch(
      `${baseUrl}/imports/${emptyJobId}/errors/export`,
    );

    expect(response.status).toBe(200);

    const rows = parse(await response.text()) as string[][];

    expect(rows).toEqual([
      ['Row Number', 'Error Type', 'Error Reason', 'Created At'],
    ]);
  });

  /** Geçersiz parametrelerin reddedildiğini doğrular. */
  it('should reject invalid report parameters', async () => {
    const paths = [
      `/imports/${mixedJobId}/errors?page=0`,
      `/imports/${mixedJobId}/errors?page=100001`,
      `/imports/${mixedJobId}/errors?limit=101`,
      `/imports/${mixedJobId}/errors?limit=abc`,
      `/imports/${mixedJobId}/errors?errorType=unknown`,
      `/imports/${mixedJobId}/errors/export?errorType=unknown`,
      '/imports/invalid-id/summary',
    ];

    for (const path of paths) {
      const response = await fetch(`${baseUrl}${path}`);

      expect(response.status).toBe(400);
      await response.text();
    }
  });

  /** Bulunmayan aktarım kayıtlarında 404 döndüğünü doğrular. */
  it('should return 404 for missing imports', async () => {
    const missingId = randomUUID();

    const endpoints = ['errors', 'summary', 'errors/export'];

    for (const endpoint of endpoints) {
      const response = await fetch(
        `${baseUrl}/imports/${missingId}/${endpoint}`,
      );

      expect(response.status).toBe(404);
      await response.text();
    }
  });

  /** Export başladıktan sonra eklenen hataların dışarıda kaldığını doğrular. */
  it('should preserve the export row boundary', async () => {
    const reportService = app.get(ImportReportService);

    const stream = await reportService.exportErrors(activeJobId);

    // Export sınırı alındıktan sonra yeni batch kaydedilir.
    await dataSource.transaction(async (manager) => {
      await manager.query(
        `
        INSERT INTO import_errors (
          import_job_id,
          row_number,
          error_type,
          error_reason
        )
        VALUES (
          $1, 3, 'validation', 'Invalid phone'
        )
        `,
        [activeJobId],
      );

      await manager.query(
        `
        UPDATE import_jobs
        SET processed_rows = 2,
            error_rows = 2
        WHERE id = $1
        `,
        [activeJobId],
      );
    });

    let csv = '';

    for await (const chunk of stream) {
      csv += chunk.toString();
    }

    const rows = parse(csv) as string[][];

    // Yeni hata kaydı ilk raporun sınırına dahil değildir.
    expect(rows).toHaveLength(2);
    expect(rows[1][0]).toBe('2');

    const response = await fetch(`${baseUrl}/imports/${activeJobId}/errors`);

    expect(response.status).toBe(200);

    // Yeni listeleme isteği artık iki hatayı da görebilir.
    expect(await response.json()).toMatchObject({
      pagination: {
        total: 2,
      },
    });
  });
});
