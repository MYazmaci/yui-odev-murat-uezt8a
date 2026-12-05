import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { MULTER_MODULE_OPTIONS } from '@nestjs/platform-express/multer/files.constants';

import { DataSource, Like, Repository } from 'typeorm';
import request from 'supertest';

import { mkdtemp, readdir, stat, rm } from 'node:fs/promises';

import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

import { AppModule } from '../src/app.module';

import { ImportJob } from '../src/database/entities/import-job.entity';

import { ImportJobStatus } from '../src/database/enums/import-job-status.enum';

import { createCsvUploadOptions } from '../src/imports/config/upload.config';

import { CSV_REQUIRED_HEADERS } from '../src/imports/constants/csv.constants';

describe('Imports API (e2e)', () => {
  let app: INestApplication;
  let repository: Repository<ImportJob>;
  let testDirectory: string;

  // Test kayıtlarını diğer kayıtlardan ayırır.
  const prefix = `e2e-${randomUUID()}-`;

  // Test ortamında maksimum dosya boyutu 1 KiB.
  const testFileLimit = 1024;

  const validCsv = Buffer.from(
    CSV_REQUIRED_HEADERS.join(',') +
      '\n' +
      'CUST-E2E,Test,Customer,10000000146,' +
      'test@example.com,05000000001,' +
      '1990-01-01,2026-12-04T10:00:00Z\n',
  );

  /** Test uygulamasını ve geçici depolama alanını hazırlar. */
  beforeAll(async () => {
    testDirectory = await mkdtemp(join(tmpdir(), 'yui-upload-e2e-'));

    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MULTER_MODULE_OPTIONS)
      .useValue(createCsvUploadOptions(testDirectory, testFileLimit))
      .compile();

    app = moduleFixture.createNestApplication();

    await app.init();

    repository = app.get(DataSource).getRepository(ImportJob);
  });

  /** Yalnızca bu test grubunun oluşturduğu kayıtları temizler. */
  afterAll(async () => {
    try {
      if (repository) {
        await repository.delete({
          fileName: Like(`${prefix}%`),
        });
      }
    } finally {
      try {
        if (app) {
          await app.close();
        }
      } finally {
        if (testDirectory) {
          await rm(testDirectory, {
            recursive: true,
            force: true,
          });
        }
      }
    }
  });

  /** Geçerli bir CSV dosyası yükler. */
  async function uploadValidCsv() {
    return request(app.getHttpServer())
      .post('/imports/upload')
      .attach('file', validCsv, `${prefix}customers.csv`)
      .expect(201);
  }

  /** Başarısız yüklemelerin yeni dosya ve kayıt bırakmadığını doğrular. */
  async function expectRejectedUpload(
    content: Buffer,
    filename: string,
    status: number,
  ): Promise<void> {
    const filesBefore = (await readdir(testDirectory)).sort();

    const countBefore = await repository.countBy({
      fileName: Like(`${prefix}%`),
    });

    await request(app.getHttpServer())
      .post('/imports/upload')
      .attach('file', content, `${prefix}${filename}`)
      .expect(status);

    const filesAfter = (await readdir(testDirectory)).sort();

    const countAfter = await repository.countBy({
      fileName: Like(`${prefix}%`),
    });

    expect(filesAfter).toEqual(filesBefore);
    expect(countAfter).toBe(countBefore);
  }

  /** TEST 1: CSV yükleme, metadata ve fiziksel dosya kontrolü. */
  it('should upload CSV and persist metadata', async () => {
    const response = await uploadValidCsv();

    expect(response.body).toMatchObject({
      fileName: `${prefix}customers.csv`,
      fileSize: String(validCsv.length),
      status: 'pending',
      totalRows: null,
      processedRows: 0,
      successRows: 0,
      errorRows: 0,
      duplicateRows: 0,
    });

    expect(response.body).not.toHaveProperty('storageKey');

    const job = await repository.findOneByOrFail({
      id: response.body.id,
    });

    expect(job.status).toBe(ImportJobStatus.PENDING);

    const file = await stat(join(testDirectory, job.storageKey));

    expect(file.size).toBe(validCsv.length);
  });

  /** TEST 2: Aktarım detaylarını gerçek UUID ile getirir. */
  it('should return import details', async () => {
    const uploaded = await uploadValidCsv();

    const response = await request(app.getHttpServer())
      .get(`/imports/${uploaded.body.id}`)
      .expect(200);

    expect(response.body.id).toBe(uploaded.body.id);

    expect(response.body.status).toBe('pending');
  });

  /** TEST 3: Aktarım geçmişini sayfalama ile getirir. */
  it('should return paginated imports', async () => {
    const uploaded = await uploadValidCsv();

    const response = await request(app.getHttpServer())
      .get('/imports?page=1&limit=20')
      .expect(200);

    expect(response.body.pagination).toMatchObject({
      page: 1,
      limit: 20,
    });

    expect(response.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: uploaded.body.id,
        }),
      ]),
    );
  });

  /** TEST 4: Dosya gönderilmediğinde isteği reddeder. */
  it('should reject missing files', async () => {
    await request(app.getHttpServer()).post('/imports/upload').expect(400);
  });

  /** TEST 5: CSV dışındaki dosya uzantılarını reddeder. */
  it('should reject invalid extensions', async () => {
    await expectRejectedUpload(
      Buffer.from('Invalid content'),
      'invalid.txt',
      400,
    );
  });

  /** TEST 6: Hatalı kolonları reddeder ve dosyayı siler. */
  it('should reject invalid CSV headers', async () => {
    await expectRejectedUpload(Buffer.from('Name,Email\n'), 'invalid.csv', 400);
  });

  /** TEST 7: Boş CSV dosyalarını reddeder. */
  it('should reject empty files', async () => {
    await expectRejectedUpload(Buffer.alloc(0), 'empty.csv', 400);
  });

  /** TEST 8: Dosya boyutu sınırını aşan yüklemeyi reddeder. */
  it('should reject oversized files', async () => {
    await expectRejectedUpload(
      Buffer.alloc(testFileLimit + 1, 'a'),
      'oversized.csv',
      413,
    );
  });

  /** TEST 9: Geçersiz UUID formatını reddeder. */
  it('should reject invalid UUID', async () => {
    await request(app.getHttpServer()).get('/imports/123').expect(400);
  });

  /** TEST 10: Bulunamayan aktarım için 404 döndürür. */
  it('should return 404 for unknown imports', async () => {
    await request(app.getHttpServer())
      .get(`/imports/${randomUUID()}`)
      .expect(404);
  });

  /** TEST 11: Geçersiz sayfa numarasını reddeder. */
  it('should reject invalid page number', async () => {
    await request(app.getHttpServer())
      .get('/imports?page=0&limit=20')
      .expect(400);
  });

  /** TEST 12: Maksimum sayfalama sınırını uygular. */
  it('should reject invalid page limit', async () => {
    await request(app.getHttpServer())
      .get('/imports?page=1&limit=500')
      .expect(400);
  });

  /** TEST 13: Sistem genelindeki aktarım istatistiklerini doğrular. */
  it('should return accurate global import statistics', async () => {
    const before = await request(app.getHttpServer())
      .get('/imports/statistics')
      .expect(200);

    const now = new Date();

    // Aggregate sorgusunu doğrulamak için sentetik aktarım kayıtları oluşturur.
    await repository.insert([
      {
        fileName: `${prefix}statistics-pending.csv`,
        storageKey: `${randomUUID()}.csv`,
        fileSize: '282',
        status: ImportJobStatus.PENDING,
        totalRows: null,
        processedRows: 0,
        successRows: 0,
        errorRows: 0,
        duplicateRows: 0,
      },
      {
        fileName: `${prefix}statistics-processing.csv`,
        storageKey: `${randomUUID()}.csv`,
        fileSize: '282',
        status: ImportJobStatus.PROCESSING,
        totalRows: null,
        processedRows: 3,
        successRows: 1,
        errorRows: 1,
        duplicateRows: 1,
        startedAt: now,
      },
      {
        fileName: `${prefix}statistics-completed.csv`,
        storageKey: `${randomUUID()}.csv`,
        fileSize: '282',
        status: ImportJobStatus.COMPLETED,
        totalRows: 2,
        processedRows: 2,
        successRows: 2,
        errorRows: 0,
        duplicateRows: 0,
        startedAt: now,
        completedAt: now,
      },
    ]);

    const after = await request(app.getHttpServer())
      .get('/imports/statistics')
      .expect(200);

    expect(after.body).toEqual({
      totalImports: before.body.totalImports + 3,
      activeImports: before.body.activeImports + 2,
      processedRows: before.body.processedRows + 5,
      successRows: before.body.successRows + 3,
      errorRows: before.body.errorRows + 1,
      duplicateRows: before.body.duplicateRows + 1,
    });

    expect(after.body.processedRows).toBe(
      after.body.successRows + after.body.errorRows + after.body.duplicateRows,
    );
  });
});
