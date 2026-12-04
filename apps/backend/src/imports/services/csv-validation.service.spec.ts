import { BadRequestException } from '@nestjs/common';

import { mkdtemp, writeFile, rm } from 'node:fs/promises';

import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { CsvValidationService } from './csv-validation.service';

import {
  CSV_REQUIRED_HEADERS,
  CSV_MAX_HEADER_SIZE,
} from '../constants/csv.constants';

describe('CsvValidationService', () => {
  let service: CsvValidationService;
  let testDirectory: string;

  const validHeader = CSV_REQUIRED_HEADERS.join(',');

  /** Her test için bağımsız geçici klasör oluşturur. */
  beforeEach(async () => {
    service = new CsvValidationService();

    testDirectory = await mkdtemp(join(tmpdir(), 'yui-csv-test-'));
  });

  /** Test tamamlandığında geçici dosyaları temizler. */
  afterEach(async () => {
    await rm(testDirectory, {
      recursive: true,
      force: true,
    });
  });

  /** Verilen içerikle geçici CSV dosyası oluşturur. */
  async function createCsv(content: string | Buffer): Promise<string> {
    const filePath = join(testDirectory, 'customers.csv');

    await writeFile(filePath, content);

    return filePath;
  }

  // Geçerli CSV başlıklarını kabul etmelidir.
  it('should accept valid CSV headers', async () => {
    const filePath = await createCsv(`${validHeader}\n`);

    await expect(service.validateHeaders(filePath)).resolves.toBeUndefined();
  });

  // Windows satır sonlarını desteklemelidir.
  it('should accept CRLF line endings', async () => {
    const filePath = await createCsv(`${validHeader}\r\n`);

    await expect(service.validateHeaders(filePath)).resolves.toBeUndefined();
  });

  // UTF-8 BOM içeren dosyaları kabul etmelidir.
  it('should accept UTF-8 BOM', async () => {
    const filePath = await createCsv(`\uFEFF${validHeader}\n`);

    await expect(service.validateHeaders(filePath)).resolves.toBeUndefined();
  });

  // Eksik CSV kolonlarını reddetmelidir.
  it('should reject missing headers', async () => {
    const filePath = await createCsv('Customer ID,First Name,Email\n');

    await expect(service.validateHeaders(filePath)).rejects.toThrow(
      BadRequestException,
    );
  });

  // Fazladan CSV kolonlarını reddetmelidir.
  it('should reject additional headers', async () => {
    const filePath = await createCsv(`${validHeader},Extra Column\n`);

    await expect(service.validateHeaders(filePath)).rejects.toThrow(
      BadRequestException,
    );
  });

  // Yanlış kolon sıralamasını reddetmelidir.
  it('should reject incorrect header order', async () => {
    const headers = [...CSV_REQUIRED_HEADERS].reverse();

    const filePath = await createCsv(`${headers.join(',')}\n`);

    await expect(service.validateHeaders(filePath)).rejects.toThrow(
      BadRequestException,
    );
  });

  // Boş dosyaların yüklenmesini engellemelidir.
  it('should reject empty CSV files', async () => {
    const filePath = await createCsv('');

    await expect(service.validateHeaders(filePath)).rejects.toThrow(
      'CSV file is empty',
    );
  });

  // Başlık boyutu sınırını uygulamalıdır.
  it('should reject oversized headers', async () => {
    const filePath = await createCsv('A'.repeat(CSV_MAX_HEADER_SIZE + 1));

    await expect(service.validateHeaders(filePath)).rejects.toThrow(
      'CSV header is too large',
    );
  });

  // Geçersiz UTF-8 kodlamasını reddetmelidir.
  it('should reject invalid UTF-8 encoding', async () => {
    const filePath = await createCsv(Buffer.from([0xff, 0xfe, 0x00]));

    await expect(service.validateHeaders(filePath)).rejects.toThrow(
      'CSV must use UTF-8 encoding',
    );
  });
});
