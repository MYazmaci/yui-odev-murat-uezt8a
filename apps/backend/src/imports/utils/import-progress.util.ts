// İlerleme hesaplaması için gerekli aktarım bilgilerini tanımlar.
export interface ImportProgressInput {
  status: string;
  totalRows: number | null;
  processedRows: number;
  uploadedAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
}

// Hesaplanan aktarım istatistiklerini temsil eder.
export interface ImportProgress {
  percentage: number | null;
  elapsedMs: number | null;
  queueWaitMs: number | null;
  rowsPerSecond: number | null;
}

/** Aktarım sayaçlarından ilerleme ve performans bilgilerini hesaplar. */
export function calculateImportProgress(
  job: ImportProgressInput,
  now = new Date(),
): ImportProgress {
  let percentage: number | null = null;

  const isCompleted =
    job.status === 'completed' || job.status === 'partially_completed';

  // Toplam kayıt sayısı biliniyorsa ilerleme yüzdesini hesaplar.
  if (job.totalRows !== null && job.totalRows > 0) {
    percentage = Math.min(
      100,
      Math.round((job.processedRows / job.totalRows) * 10000) / 100,
    );
  } else if (job.totalRows === 0 && isCompleted) {
    percentage = 100;
  }

  // Henüz başlamamış işler için süre ve hız hesaplamaz.
  if (!job.startedAt) {
    return {
      percentage,
      elapsedMs: null,
      queueWaitMs: null,
      rowsPerSecond: null,
    };
  }

  // Tamamlanan işlerde bitiş zamanını kullanır.
  const endTime = job.completedAt ?? now;

  // İşlemin başlangıcından itibaren geçen süreyi hesaplar.
  const elapsedMs = Math.max(0, endTime.getTime() - job.startedAt.getTime());

  // Yükleme ile işleme başlangıcı arasındaki süreyi hesaplar.
  const queueWaitMs = Math.max(
    0,
    job.startedAt.getTime() - job.uploadedAt.getTime(),
  );

  // Saniyede ortalama işlenen kayıt sayısını hesaplar.
  const rowsPerSecond =
    elapsedMs > 0
      ? Math.round((job.processedRows / (elapsedMs / 1000)) * 100) / 100
      : null;

  return {
    percentage,
    elapsedMs,
    queueWaitMs,
    rowsPerSecond,
  };
}
