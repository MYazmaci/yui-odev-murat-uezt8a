import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { unlink } from 'node:fs/promises';

import { ImportJob } from '../database/entities/import-job.entity';
import { ImportJobStatus } from '../database/enums/import-job-status.enum';
import { CsvValidationService } from './services/csv-validation.service';

import { calculateImportProgress } from './utils/import-progress.util';

import type { ImportStatistics } from './interfaces/import-statistics.interface';

@Injectable()
export class ImportsService {
  private readonly logger = new Logger(ImportsService.name);

  constructor(
    @InjectRepository(ImportJob)
    private readonly importJobRepository: Repository<ImportJob>,

    private readonly csvValidationService: CsvValidationService,
  ) {}

  /** CSV dosyasını doğrular ve yeni aktarım kaydı oluşturur. */
  async createImport(file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('CSV file is required');
    }

    try {
      // Dosya adının veritabanı kolon sınırını aşmasını engeller.
      if (file.originalname.length > 255) {
        throw new BadRequestException('File name is too long');
      }

      // CSV başlıklarının geçerli olduğunu kontrol eder.
      await this.csvValidationService.validateHeaders(file.path);

      // Aktarım kaydının metadata bilgilerini hazırlar.
      const importJob = this.importJobRepository.create({
        fileName: file.originalname,
        storageKey: file.filename,
        fileSize: String(file.size),
        status: ImportJobStatus.PENDING,
      });

      const savedJob = await this.importJobRepository.save(importJob);

      this.logger.log(`Import job created: ${savedJob.id}`);

      return this.toResponse(savedJob);
    } catch (error) {
      // Başarısız yüklemede kullanılmayan dosyayı temizler.
      await this.removeFile(file.path);

      throw error;
    }
  }

  /** Aktarım geçmişini sayfalama desteğiyle listeler. */
  async findAll(page: number, limit: number) {
    if (
      !Number.isSafeInteger(page) ||
      !Number.isSafeInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100 ||
      page > 100_000
    ) {
      throw new BadRequestException('Invalid pagination parameters');
    }

    const [items, total] = await this.importJobRepository.findAndCount({
      order: {
        uploadedAt: 'DESC',
        id: 'DESC',
      },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      items: items.map((item) => this.toResponse(item)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /** Sistem genelindeki aktarım istatistiklerini hesaplar. */
  async getStatistics(): Promise<ImportStatistics> {
    const [result] = await this.importJobRepository.query(
      `
      SELECT
        COUNT(*) AS "totalImports",

        COUNT(*) FILTER (
          WHERE status IN ($1, $2)
        ) AS "activeImports",

        COALESCE(SUM(processed_rows), 0)
          AS "processedRows",

        COALESCE(SUM(success_rows), 0)
          AS "successRows",

        COALESCE(SUM(error_rows), 0)
          AS "errorRows",

        COALESCE(SUM(duplicate_rows), 0)
          AS "duplicateRows"

      FROM import_jobs
    `,
      [ImportJobStatus.PENDING, ImportJobStatus.PROCESSING],
    );

    const statistics: ImportStatistics = {
      totalImports: Number(result.totalImports),
      activeImports: Number(result.activeImports),
      processedRows: Number(result.processedRows),
      successRows: Number(result.successRows),
      errorRows: Number(result.errorRows),
      duplicateRows: Number(result.duplicateRows),
    };

    // JavaScript sayı sınırında hassasiyet kaybını önler.
    if (
      !Object.values(statistics).every(
        (value) => Number.isSafeInteger(value) && value >= 0,
      )
    ) {
      throw new Error('Invalid import statistics');
    }

    return statistics;
  }

  /** Benzersiz aktarım numarasına göre işlem detayını getirir. */
  async findOne(id: string) {
    const importJob = await this.importJobRepository.findOneBy({ id });

    if (!importJob) {
      throw new NotFoundException('Import job not found');
    }

    return this.toResponse(importJob);
  }

  /** Başarısız yüklemelerde disk üzerindeki dosyayı siler. */
  private async removeFile(filePath: string): Promise<void> {
    try {
      await unlink(filePath);
    } catch {
      // Temizlik hatasının asıl hatayı gizlemesini önler.
      this.logger.warn('Failed to remove uploaded file');
    }
  }

  /** API cevabına yalnızca paylaşılması gereken alanları ekler. */
  /** Aktarım kaydını istatistikleriyle birlikte API yanıtına dönüştürür. */
  private toResponse(job: ImportJob) {
    return {
      id: job.id,
      fileName: job.fileName,
      fileSize: job.fileSize,
      status: job.status,

      totalRows: job.totalRows,
      processedRows: job.processedRows,
      successRows: job.successRows,
      errorRows: job.errorRows,
      duplicateRows: job.duplicateRows,

      uploadedAt: job.uploadedAt,
      startedAt: job.startedAt,
      completedAt: job.completedAt,
      updatedAt: job.updatedAt,

      failureReason: job.failureReason,

      progress: calculateImportProgress(job),
    };
  }
}
