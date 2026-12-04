// Transaction için toplam deneme sayısı.
export const TRANSACTION_MAX_ATTEMPTS = 3;

// Yeniden deneme için başlangıç bekleme süresi.
export const TRANSACTION_RETRY_DELAY_MS = 100;

// Yeniden denenebilecek PostgreSQL hata kodları.
export const RETRYABLE_TRANSACTION_CODES = ['40P01', '40001'] as const;
