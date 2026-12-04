import { jest } from '@jest/globals';
import { QueryFailedError } from 'typeorm';

import { withTransactionRetry } from './transaction-retry.util';

describe('Transaction Retry', () => {
  /** Test için PostgreSQL hata kodu oluşturur. */
  function createDatabaseError(code: string): QueryFailedError {
    return new QueryFailedError(
      'TEST QUERY',
      [],
      Object.assign(new Error('Database test error'), { code }),
    );
  }

  /** Başarılı işlemin tekrar çalıştırılmadığını doğrular. */
  it('should return successful result immediately', async () => {
    const operation = jest
      .fn<() => Promise<string>>()
      .mockResolvedValue('success');

    await expect(withTransactionRetry(operation)).resolves.toBe('success');

    expect(operation).toHaveBeenCalledTimes(1);
  });

  /** Geçici PostgreSQL hatalarında retry davranışını doğrular. */
  it.each(['40P01', '40001'])(
    'should retry database error %s',
    async (code) => {
      const operation = jest
        .fn<() => Promise<string>>()
        .mockRejectedValueOnce(createDatabaseError(code))
        .mockResolvedValueOnce('success');

      await expect(withTransactionRetry(operation)).resolves.toBe('success');

      expect(operation).toHaveBeenCalledTimes(2);
    },
  );

  /** Kalıcı veri bütünlüğü hatalarının tekrar denenmediğini doğrular. */
  it('should not retry constraint violations', async () => {
    const error = createDatabaseError('23514');

    const operation = jest.fn<() => Promise<string>>().mockRejectedValue(error);

    await expect(withTransactionRetry(operation)).rejects.toBe(error);

    expect(operation).toHaveBeenCalledTimes(1);
  });

  /** Maksimum deneme sınırının aşılmadığını doğrular. */
  it('should stop after maximum attempts', async () => {
    const error = createDatabaseError('40P01');

    const operation = jest.fn<() => Promise<string>>().mockRejectedValue(error);

    await expect(withTransactionRetry(operation)).rejects.toBe(error);

    expect(operation).toHaveBeenCalledTimes(3);
  });

  /** Geçersiz retry ayarlarının reddedildiğini doğrular. */
  it('should reject invalid retry attempts', async () => {
    const operation = jest.fn<() => Promise<string>>();

    await expect(withTransactionRetry(operation, 0)).rejects.toThrow(
      'Invalid retry attempts',
    );

    expect(operation).not.toHaveBeenCalled();
  });
});
