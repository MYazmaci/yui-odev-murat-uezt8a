import { BadRequestException, NotFoundException } from '@nestjs/common';

import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { jest } from '@jest/globals';

import { mkdtemp, writeFile, access, rm } from 'node:fs/promises';

import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';

import { ImportsService } from './imports.service';
import { CsvValidationService } from './services/csv-validation.service';
import { ImportJob } from '../database/entities/import-job.entity';
import { ImportJobStatus } from '../database/enums/import-job-status.enum';

describe('ImportsService', () => {
  let service: ImportsService;
  let module: TestingModule;
  let testDirectory: string;

  // Gerçek veritabanı işlemlerini taklit eder.
  const repository = {
    create: jest.fn<(data: Partial<ImportJob>) => ImportJob>(),

    save: jest.fn<(job: ImportJob) => Promise<ImportJob>>(),

    findAndCount: jest.fn<() => Promise<[ImportJob[], number]>>(),

    findOneBy: jest.fn<() => Promise<ImportJob | null>>(),
  };

  // CSV doğrulama servisini taklit eder.
  const csvValidator = {
    validateHeaders: jest.fn<(filePath: string) => Promise<void>>(),
  };

  // Testlerde kullanılacak örnek aktarım kaydı.
  const mockJob = Object.assign(new ImportJob(), {
    id: '550e8400-e29b-41d4-a716-446655440000',
    fileName: 'customers.csv',
    storageKey: 'test-storage.csv',
    fileSize: '100',
    status: ImportJobStatus.PENDING,
    totalRows: null,
    processedRows: 0,
    successRows: 0,
    errorRows: 0,
    duplicateRows: 0,
    uploadedAt: new Date(),
    updatedAt: new Date(),
    startedAt: null,
    completedAt: null,
  });

  /** Her test öncesinde servis ve mock bağımlılıklarını hazırlar. */
  beforeEach(async () => {
    jest.resetAllMocks();

    testDirectory = await mkdtemp(join(tmpdir(), 'yui-import-test-'));

    repository.create.mockReturnValue(mockJob);
    repository.save.mockResolvedValue(mockJob);

    repository.findAndCount.mockResolvedValue([[mockJob], 1]);

    repository.findOneBy.mockResolvedValue(mockJob);

    csvValidator.validateHeaders.mockResolvedValue(undefined);

    module = await Test.createTestingModule({
      providers: [
        ImportsService,
        {
          provide: getRepositoryToken(ImportJob),
          useValue: repository,
        },
        {
          provide: CsvValidationService,
          useValue: csvValidator,
        },
      ],
    }).compile();

    service = module.get(ImportsService);
  });

  /** Test sonrasında geçici kaynakları temizler. */
  afterEach(async () => {
    await module.close();

    await rm(testDirectory, {
      recursive: true,
      force: true,
    });
  });

  /** Test için geçici bir Multer dosya nesnesi oluşturur. */
  async function createMockFile(): Promise<Express.Multer.File> {
    const filePath = join(testDirectory, 'test-storage.csv');

    const content = Buffer.alloc(100, 'a');

    await writeFile(filePath, content);

    return {
      fieldname: 'file',
      originalname: 'customers.csv',
      encoding: '7bit',
      mimetype: 'text/csv',
      size: content.length,
      destination: testDirectory,
      filename: 'test-storage.csv',
      path: filePath,
      buffer: content,
      stream: Readable.from([content]),
    };
  }

  /** TEST 1: Geçerli dosya için aktarım kaydı oluşturur. */
  it('should create an import job', async () => {
    const file = await createMockFile();

    const result = await service.createImport(file);

    expect(csvValidator.validateHeaders).toHaveBeenCalledWith(file.path);

    expect(repository.create).toHaveBeenCalledWith({
      fileName: file.originalname,
      storageKey: file.filename,
      fileSize: '100',
      status: ImportJobStatus.PENDING,
    });

    expect(repository.save).toHaveBeenCalledWith(mockJob);

    expect(result.id).toBe(mockJob.id);
    expect(result.status).toBe(ImportJobStatus.PENDING);

    expect(result).not.toHaveProperty('storageKey');

    await expect(access(file.path)).resolves.toBeUndefined();
  });

  /** TEST 2: Dosya gönderilmediğinde isteği reddeder. */
  it('should reject missing files', async () => {
    await expect(service.createImport()).rejects.toThrow(BadRequestException);

    expect(repository.save).not.toHaveBeenCalled();
  });

  /** TEST 3: CSV doğrulaması başarısızsa dosyayı siler. */
  it('should remove file after validation failure', async () => {
    const file = await createMockFile();

    csvValidator.validateHeaders.mockRejectedValueOnce(
      new BadRequestException('Invalid CSV headers'),
    );

    await expect(service.createImport(file)).rejects.toThrow(
      'Invalid CSV headers',
    );

    expect(repository.save).not.toHaveBeenCalled();

    await expect(access(file.path)).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });

  /** TEST 4: Veritabanı kayıt hatasında dosyayı siler. */
  it('should remove file after database failure', async () => {
    const file = await createMockFile();

    repository.save.mockRejectedValueOnce(
      new Error('Database connection failed'),
    );

    await expect(service.createImport(file)).rejects.toThrow(
      'Database connection failed',
    );

    await expect(access(file.path)).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });

  /** TEST 5: Aktarım geçmişini sayfalama ile döndürür. */
  it('should return paginated import jobs', async () => {
    const result = await service.findAll(1, 20);

    expect(repository.findAndCount).toHaveBeenCalledWith({
      order: {
        uploadedAt: 'DESC',
        id: 'DESC',
      },
      skip: 0,
      take: 20,
    });

    expect(result.items).toHaveLength(1);

    expect(result.pagination).toEqual({
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
    });
  });

  /** TEST 6: Geçersiz sayfalama değerlerini reddeder. */
  it('should reject invalid pagination', async () => {
    await expect(service.findAll(0, 20)).rejects.toThrow(BadRequestException);

    await expect(service.findAll(1, 500)).rejects.toThrow(BadRequestException);

    expect(repository.findAndCount).not.toHaveBeenCalled();
  });

  /** TEST 7: Aktarım numarasına göre işlem detayını getirir. */
  it('should return an import job by ID', async () => {
    const result = await service.findOne(mockJob.id);

    expect(repository.findOneBy).toHaveBeenCalledWith({
      id: mockJob.id,
    });

    expect(result.id).toBe(mockJob.id);
  });

  /** TEST 8: Bulunamayan aktarım için 404 hatası üretir. */
  it('should reject unknown import jobs', async () => {
    repository.findOneBy.mockResolvedValueOnce(null);

    await expect(service.findOne(mockJob.id)).rejects.toThrow(
      NotFoundException,
    );
  });
});
