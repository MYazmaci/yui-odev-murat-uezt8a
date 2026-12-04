import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { CsvReaderService } from './csv-reader.service';
import { CsvRecord } from '../interfaces/csv-record.interface';
import { CSV_REQUIRED_HEADERS } from '../constants/csv.constants';

describe('CsvReaderService', () => {
  let service: CsvReaderService;
  let directory: string;
  let filePath: string;

  const header = CSV_REQUIRED_HEADERS.join(',');

  const firstRecord =
    'CUST-001,Test,Customer,10000000146,test@example.com,05000000001,1990-01-15,2026-12-04T10:00:00Z';

  /** Her test için izole bir dosya ortamı hazırlar. */
  beforeEach(async () => {
    service = new CsvReaderService();

    directory = await mkdtemp(join(tmpdir(), 'yui-csv-reader-'));

    filePath = join(directory, 'customers.csv');
  });

  /** Geçici test dosyalarını temizler. */
  afterEach(async () => {
    await rm(directory, {
      recursive: true,
      force: true,
    });
  });

  /** Test amacıyla üretilen kayıtları bir dizide toplar. */
  async function collect(maxRecords?: number): Promise<CsvRecord[]> {
    const records: CsvRecord[] = [];

    for await (const record of service.read(filePath, maxRecords)) {
      records.push(record);
    }

    return records;
  }

  /** Başlığın müşteri kaydı olarak dönmediğini doğrular. */
  it('should skip header and yield customer records', async () => {
    await writeFile(filePath, `${header}\n${firstRecord}\n`);

    const records = await collect();

    expect(records).toHaveLength(1);
    expect(records[0].rowNumber).toBe(2);
    expect(records[0].fields).toHaveLength(8);
    expect(records[0].fields[0]).toBe('CUST-001');
  });

  /** Hatalı kolon sayısına sahip kayıtların kaybolmadığını doğrular. */
  it('should yield records with missing columns', async () => {
    await writeFile(filePath, `${header}\nCUST-002,Test\n`);

    const records = await collect();

    expect(records).toHaveLength(1);
    expect(records[0].fields).toHaveLength(2);
    expect(records[0].rowNumber).toBe(2);
  });

  /** Geçersiz başlığın reddedildiğini doğrular. */
  it('should reject invalid headers', async () => {
    await writeFile(filePath, 'ID,Name\n1,Test\n');

    await expect(collect()).rejects.toThrow('Invalid CSV headers');
  });

  /** Boş dosyanın reddedildiğini doğrular. */
  it('should reject empty files', async () => {
    await writeFile(filePath, '');

    await expect(collect()).rejects.toThrow('CSV file is empty');
  });

  /** Maksimum kayıt sınırının uygulandığını doğrular. */
  it('should reject files exceeding record limit', async () => {
    await writeFile(filePath, `${header}\n${firstRecord}\n${firstRecord}\n`);

    await expect(collect(1)).rejects.toThrow('CSV record limit exceeded');
  });

  /** Mevcut olmayan dosyalarda okuma hatasını doğrular. */
  it('should propagate file read errors', async () => {
    await expect(collect()).rejects.toThrow();
  });

  /** Yalnızca başlık içeren dosyayı doğrular. */
  it('should return no records for header-only files', async () => {
    await writeFile(filePath, `${header}\n`);

    await expect(collect()).resolves.toEqual([]);
  });
});
