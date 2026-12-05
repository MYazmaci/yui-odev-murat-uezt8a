import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Readable } from 'node:stream';

import { ImportError } from '../../database/entities/import-error.entity';
import { ImportsService } from '../imports.service';
import { createCsvRow } from '../utils/csv-export.util';

const ERROR_EXPORT_BATCH_SIZE = 500;

@Injectable()
export class ImportReportService {
  constructor(
    @InjectRepository(ImportError)
    private readonly errorRepository: Repository<ImportError>,

    private readonly importsService: ImportsService,
  ) {}

  /** Hata türü filtresinin geçerli olup olmadığını kontrol eder. */
  private validateErrorType(errorType?: string): void {
    if (
      errorType !== undefined &&
      errorType !== 'validation' &&
      errorType !== 'duplicate'
    ) {
      throw new BadRequestException(
        'Error type must be validation or duplicate',
      );
    }
  }

  /** Aktarıma ait temel hata sorgusunu oluşturur. */
  private createErrorQuery(importJobId: string, errorType?: string) {
    const query = this.errorRepository
      .createQueryBuilder('error')
      .select([
        'error.id',
        'error.rowNumber',
        'error.errorType',
        'error.errorReason',
        'error.createdAt',
      ])
      .where('error.importJobId = :importJobId', {
        importJobId,
      });

    if (errorType !== undefined) {
      query.andWhere('error.errorType = :errorType', {
        errorType,
      });
    }

    return query;
  }

  /** Hatalı kayıtları filtreli ve sayfalanmış olarak döndürür. */
  async findErrors(
    importJobId: string,
    page = 1,
    limit = 20,
    errorType?: string,
  ) {
    if (!Number.isInteger(page) || page < 1 || page > 100000) {
      throw new BadRequestException('Invalid page number');
    }

    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException('Invalid page limit');
    }

    this.validateErrorType(errorType);

    // Aktarım kaydının mevcut olduğunu doğrular.
    await this.importsService.findOne(importJobId);

    const [errors, total] = await this.createErrorQuery(importJobId, errorType)
      .orderBy('error.rowNumber', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      items: errors.map((error) => ({
        id: error.id,
        rowNumber: error.rowNumber,
        errorType: error.errorType,
        errorReason: error.errorReason,
        createdAt: error.createdAt,
      })),

      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /** Aktarım sayaçlarından özet raporu oluşturur. */
  async getSummary(importJobId: string) {
    const job = await this.importsService.findOne(importJobId);

    const processedRows = job.processedRows;

    const calculateRate = (count: number): number => {
      return processedRows > 0
        ? Math.round((count / processedRows) * 10000) / 100
        : 0;
    };

    return {
      id: job.id,
      fileName: job.fileName,
      status: job.status,

      totalRows: job.totalRows,
      processedRows,

      successRows: job.successRows,
      errorRows: job.errorRows,
      duplicateRows: job.duplicateRows,

      rejectedRows: job.errorRows + job.duplicateRows,

      successRate: calculateRate(job.successRows),
      errorRate: calculateRate(job.errorRows),
      duplicateRate: calculateRate(job.duplicateRows),

      uploadedAt: job.uploadedAt,
      startedAt: job.startedAt,
      completedAt: job.completedAt,

      failureReason: job.failureReason,
      progress: job.progress,
    };
  }

  /** Hata raporunu belleği doldurmadan CSV stream olarak oluşturur. */
  async exportErrors(
    importJobId: string,
    errorType?: string,
  ): Promise<Readable> {
    this.validateErrorType(errorType);

    const job = await this.importsService.findOne(importJobId);

    // Export başlangıcında işlenmiş son satırı sabitler.
    const maxRowNumber = job.processedRows + 1;

    return Readable.from(
      this.generateCsv(importJobId, maxRowNumber, errorType),
      {
        objectMode: false,
        highWaterMark: 16 * 1024,
      },
    );
  }

  /** Hata kayıtlarını keyset pagination ile parça parça okur. */
  private async *generateCsv(
    importJobId: string,
    maxRowNumber: number,
    errorType?: string,
  ): AsyncGenerator<string> {
    yield createCsvRow([
      'Row Number',
      'Error Type',
      'Error Reason',
      'Created At',
    ]);

    let lastRowNumber = 1;

    while (true) {
      const errors = await this.createErrorQuery(importJobId, errorType)
        .andWhere('error.rowNumber > :lastRowNumber', {
          lastRowNumber,
        })
        .andWhere('error.rowNumber <= :maxRowNumber', {
          maxRowNumber,
        })
        .orderBy('error.rowNumber', 'ASC')
        .take(ERROR_EXPORT_BATCH_SIZE)
        .getMany();

      if (errors.length === 0) {
        break;
      }

      for (const error of errors) {
        yield createCsvRow([
          error.rowNumber,
          error.errorType,
          error.errorReason,
          error.createdAt.toISOString(),
        ]);

        lastRowNumber = error.rowNumber;
      }

      if (errors.length < ERROR_EXPORT_BATCH_SIZE) {
        break;
      }
    }
  }
}
