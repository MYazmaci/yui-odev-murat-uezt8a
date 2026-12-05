import { Transform } from 'node:stream';
import { TextDecoder } from 'node:util';

/** Stream içerisindeki verilerin geçerli UTF-8 olduğunu doğrular. */
export function createUtf8ValidationStream(): Transform {
  const decoder = new TextDecoder('utf-8', {
    fatal: true,
  });

  return new Transform({
    /** Her veri parçasının karakter kodlamasını kontrol eder. */
    transform(chunk: Buffer, _encoding, callback) {
      try {
        decoder.decode(chunk, {
          stream: true,
        });

        callback(null, chunk);
      } catch {
        callback(new Error('CSV contains invalid UTF-8 encoding'));
      }
    },

    /** Dosya sonunda eksik karakter dizisi olmadığını doğrular. */
    flush(callback) {
      try {
        decoder.decode();

        callback();
      } catch {
        callback(new Error('CSV contains invalid UTF-8 encoding'));
      }
    },
  });
}
