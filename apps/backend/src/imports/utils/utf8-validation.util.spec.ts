import { Readable, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createUtf8ValidationStream } from './utf8-validation.util';
import { CsvReaderService } from '../services/csv-reader.service';
import { CSV_REQUIRED_HEADERS } from '../constants/csv.constants';

describe('UTF-8 Validation', () => {
  /** Verileri UTF-8 doğrulama stream'inden geçirir. */
  async function validateChunks(chunks: Buffer[]): Promise<Buffer> {
    const output: Buffer[] = [];

    await pipeline(
      Readable.from(chunks),
      createUtf8ValidationStream(),
      new Writable({
        write(chunk: Buffer, _encoding, callback) {
          output.push(Buffer.from(chunk));
          callback();
        },
      }),
    );

    return Buffer.concat(output);
  }

  /** Geçerli Türkçe ve Unicode karakterleri doğrular. */
  it('should accept valid UTF-8 characters', async () => {
    const input = Buffer.from('İstanbul, Çağrı, Şükrü, Üsküp, 😊', 'utf8');

    const result = await validateChunks([input]);

    expect(result).toEqual(input);
  });

  /** İki chunk arasında bölünen karakterleri doğrular. */
  it('should accept split multibyte characters', async () => {
    const input = Buffer.from('ş😊', 'utf8');

    const chunks = Array.from(input, (byte) => Buffer.from([byte]));

    const result = await validateChunks(chunks);

    expect(result).toEqual(input);
  });

  /** Geçersiz UTF-8 byte dizilerini reddeder. */
  it('should reject invalid UTF-8 sequences', async () => {
    await expect(validateChunks([Buffer.from([0xff, 0xfe])])).rejects.toThrow(
      'CSV contains invalid UTF-8 encoding',
    );
  });

  /** Dosya sonunda eksik kalan karakterleri reddeder. */
  it('should reject incomplete UTF-8 sequences', async () => {
    await expect(validateChunks([Buffer.from([0xc5])])).rejects.toThrow(
      'CSV contains invalid UTF-8 encoding',
    );
  });

  /** CSV okuyucusunun geçersiz dosya içeriğini reddettiğini doğrular. */
  it('should reject invalid UTF-8 in CSV content', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'yui-utf8-test-'));

    const filePath = join(directory, 'invalid.csv');

    try {
      const header = Buffer.from(`${CSV_REQUIRED_HEADERS.join(',')}\n`);

      const invalidContent = Buffer.from([0xff, 0xfe, 0x0a]);

      await writeFile(filePath, Buffer.concat([header, invalidContent]));

      const reader = new CsvReaderService();

      const readFile = async (): Promise<void> => {
        for await (const record of reader.read(filePath)) {
          void record;
        }
      };

      await expect(readFile()).rejects.toThrow(
        'CSV contains invalid UTF-8 encoding',
      );
    } finally {
      await rm(directory, {
        recursive: true,
        force: true,
      });
    }
  });
});
