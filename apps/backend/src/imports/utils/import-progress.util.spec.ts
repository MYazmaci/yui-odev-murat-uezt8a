import {
  calculateImportProgress,
  ImportProgressInput,
} from './import-progress.util';

describe('Import Progress', () => {
  const uploadedAt = new Date('2026-12-05T00:00:00Z');

  const startedAt = new Date('2026-12-05T00:00:02Z');

  const completedAt = new Date('2026-12-05T00:00:12Z');

  /** Testler için varsayılan aktarım bilgilerini oluşturur. */
  function createJob(
    overrides: Partial<ImportProgressInput> = {},
  ): ImportProgressInput {
    return {
      status: 'processing',
      totalRows: 1000,
      processedRows: 500,
      uploadedAt,
      startedAt,
      completedAt: null,
      ...overrides,
    };
  }

  /** Bekleyen işler için istatistiklerin boş olduğunu doğrular. */
  it('should handle pending imports', () => {
    const result = calculateImportProgress(
      createJob({
        status: 'pending',
        totalRows: null,
        processedRows: 0,
        startedAt: null,
      }),
    );

    expect(result).toEqual({
      percentage: null,
      elapsedMs: null,
      queueWaitMs: null,
      rowsPerSecond: null,
    });
  });

  /** Aktif işin ilerleme oranını ve hızını doğrular. */
  it('should calculate active import progress', () => {
    const result = calculateImportProgress(createJob(), completedAt);

    expect(result).toEqual({
      percentage: 50,
      elapsedMs: 10000,
      queueWaitMs: 2000,
      rowsPerSecond: 50,
    });
  });

  /** Toplam kayıt sayısı bilinmiyorsa yüzde hesaplanmadığını doğrular. */
  it('should handle unknown total rows', () => {
    const result = calculateImportProgress(
      createJob({
        totalRows: null,
      }),
      completedAt,
    );

    expect(result).toEqual({
      percentage: null,
      elapsedMs: 10000,
      queueWaitMs: 2000,
      rowsPerSecond: 50,
    });
  });

  /** Tamamlanan işlerin istatistiklerinin değişmediğini doğrular. */
  it('should freeze statistics for completed imports', () => {
    const result = calculateImportProgress(
      createJob({
        status: 'completed',
        processedRows: 1000,
        completedAt,
      }),
      new Date('2026-12-06T00:00:00Z'),
    );

    expect(result).toEqual({
      percentage: 100,
      elapsedMs: 10000,
      queueWaitMs: 2000,
      rowsPerSecond: 100,
    });
  });

  /** Kısmen başarılı işlemin tamamlanma oranını doğrular. */
  it('should calculate partially completed imports', () => {
    const result = calculateImportProgress(
      createJob({
        status: 'partially_completed',
        processedRows: 1000,
        completedAt,
      }),
    );

    expect(result.percentage).toBe(100);
  });

  /** Sıfır kayıtla tamamlanan dosyaların durumunu doğrular. */
  it('should handle completed empty imports', () => {
    const result = calculateImportProgress(
      createJob({
        status: 'completed',
        totalRows: 0,
        processedRows: 0,
        completedAt,
      }),
    );

    expect(result.percentage).toBe(100);
    expect(result.rowsPerSecond).toBe(0);
  });

  /** Başarısız işlemlerin istatistiklerinin korunduğunu doğrular. */
  it('should preserve failed import statistics', () => {
    const result = calculateImportProgress(
      createJob({
        status: 'failed',
        processedRows: 250,
        completedAt,
      }),
    );

    expect(result).toEqual({
      percentage: 25,
      elapsedMs: 10000,
      queueWaitMs: 2000,
      rowsPerSecond: 25,
    });
  });

  /** Sıfıra bölme hatasının engellendiğini doğrular. */
  it('should handle zero elapsed time', () => {
    const result = calculateImportProgress(
      createJob({
        processedRows: 0,
      }),
      startedAt,
    );

    expect(result.elapsedMs).toBe(0);
    expect(result.rowsPerSecond).toBeNull();
  });
});
