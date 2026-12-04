import { setTimeout as delay } from 'node:timers/promises';
import { QueryFailedError } from 'typeorm';

import {
  TRANSACTION_MAX_ATTEMPTS,
  TRANSACTION_RETRY_DELAY_MS,
  RETRYABLE_TRANSACTION_CODES,
} from '../constants/transaction.constants';

/** PostgreSQL hatasının yeniden denenebilir olup olmadığını kontrol eder. */
export function isRetryableTransactionError(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }

  const driverError = error.driverError as {
    code?: string;
  };

  return RETRYABLE_TRANSACTION_CODES.some((code) => code === driverError.code);
}

/** Geçici transaction hatalarında işlemin tamamını yeniden dener. */
export async function withTransactionRetry<T>(
  operation: () => Promise<T>,
  maxAttempts = TRANSACTION_MAX_ATTEMPTS,
): Promise<T> {
  if (!Number.isSafeInteger(maxAttempts) || maxAttempts < 1) {
    throw new Error('Invalid retry attempts');
  }

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      const canRetry =
        attempt < maxAttempts && isRetryableTransactionError(error);

      if (!canRetry) {
        throw error;
      }

      // Exponential backoff ve rastgele bekleme süresi.
      const backoff = TRANSACTION_RETRY_DELAY_MS * Math.pow(2, attempt - 1);

      const jitter = Math.floor(Math.random() * 50);

      await delay(backoff + jitter);
    }
  }

  throw new Error('Transaction retry exhausted');
}
