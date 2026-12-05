import type { Repository } from 'typeorm';

import { ImportsService } from './imports.service';

import type { ImportJob } from '../database/entities/import-job.entity';

import { ImportJobStatus } from '../database/enums/import-job-status.enum';

import type { CsvValidationService } from './services/csv-validation.service';

describe('ImportsService - Statistics', () => {
  let service: ImportsService;

  const query = jest.fn();

  beforeEach(() => {
    query.mockReset();

    const repository = {
      query,
    } as unknown as Repository<ImportJob>;

    service = new ImportsService(repository, {} as CsvValidationService);
  });

  it('returns zero statistics for an empty database', async () => {
    query.mockResolvedValue([
      {
        totalImports: '0',
        activeImports: '0',
        processedRows: '0',
        successRows: '0',
        errorRows: '0',
        duplicateRows: '0',
      },
    ]);

    await expect(service.getStatistics()).resolves.toEqual({
      totalImports: 0,
      activeImports: 0,
      processedRows: 0,
      successRows: 0,
      errorRows: 0,
      duplicateRows: 0,
    });
  });

  it('converts PostgreSQL aggregate values into numbers', async () => {
    query.mockResolvedValue([
      {
        totalImports: '3',
        activeImports: '1',
        processedRows: '1110000',
        successRows: '1100000',
        errorRows: '5000',
        duplicateRows: '5000',
      },
    ]);

    const result = await service.getStatistics();

    expect(result).toEqual({
      totalImports: 3,
      activeImports: 1,
      processedRows: 1110000,
      successRows: 1100000,
      errorRows: 5000,
      duplicateRows: 5000,
    });

    expect(query).toHaveBeenCalledTimes(1);

    expect(query).toHaveBeenCalledWith(expect.any(String), [
      ImportJobStatus.PENDING,
      ImportJobStatus.PROCESSING,
    ]);

    expect(result.processedRows).toBe(
      result.successRows + result.errorRows + result.duplicateRows,
    );
  });

  it('rejects unsafe integer values', async () => {
    query.mockResolvedValue([
      {
        totalImports: '9007199254740992',
        activeImports: '0',
        processedRows: '0',
        successRows: '0',
        errorRows: '0',
        duplicateRows: '0',
      },
    ]);

    await expect(service.getStatistics()).rejects.toThrow(
      'Invalid import statistics',
    );
  });

  it('rejects negative aggregate values', async () => {
    query.mockResolvedValue([
      {
        totalImports: '1',
        activeImports: '0',
        processedRows: '-1',
        successRows: '0',
        errorRows: '0',
        duplicateRows: '0',
      },
    ]);

    await expect(service.getStatistics()).rejects.toThrow(
      'Invalid import statistics',
    );
  });
});
