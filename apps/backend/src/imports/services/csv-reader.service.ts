import { Injectable } from '@nestjs/common';
import { createReadStream } from 'node:fs';
import { parse } from 'csv-parse';

import { CsvRecord } from '../interfaces/csv-record.interface';
import { createUtf8ValidationStream } from '../utils/utf8-validation.util';

import {
  CSV_REQUIRED_HEADERS,
  CSV_READ_CHUNK_SIZE,
  CSV_MAX_RECORD_SIZE,
  CSV_MAX_RECORDS,
} from '../constants/csv.constants';

@Injectable()
export class CsvReaderService {
  /** CSV kayıtlarını belleğe topluca yüklemeden sırayla okur. */
  async *read(
    filePath: string,
    maxRecords = CSV_MAX_RECORDS,
  ): AsyncGenerator<CsvRecord> {
    const source = createReadStream(filePath, {
      highWaterMark: CSV_READ_CHUNK_SIZE,
    });

    const parser = parse({
      bom: true,
      trim: true,
      columns: false,
      skip_empty_lines: false,
      relax_column_count: true,
      max_record_size: CSV_MAX_RECORD_SIZE,
    });

    const utf8Validator = createUtf8ValidationStream();

    // Dosya okuma hatalarını parser katmanına iletir.
    source.on('error', (error) => {
      parser.destroy(error);
    });

    // UTF-8 doğrulama hatalarını CSV parser'a iletir.
    utf8Validator.on('error', (error) => {
      parser.destroy(error);
    });

    // Dosyayı önce doğrular, ardından CSV parser'a aktarır.
    source.pipe(utf8Validator).pipe(parser);

    let rowNumber = 0;

    try {
      for await (const record of parser) {
        rowNumber++;

        const fields: string[] = record;

        // İlk kayıt müşteri verisi değil, CSV başlığıdır.
        if (rowNumber === 1) {
          this.validateHeader(fields);
          continue;
        }

        // Başlık hariç maksimum kayıt sayısını kontrol eder.
        if (rowNumber - 1 > maxRecords) {
          throw new Error('CSV record limit exceeded');
        }

        // Bir sonraki işlem katmanına tek kayıt gönderir.
        yield {
          rowNumber,
          fields,
        };
      }

      if (rowNumber === 0) {
        throw new Error('CSV file is empty');
      }
    } finally {
      // Başarı veya hata durumunda stream kaynaklarını kapatır.
      source.destroy();
      utf8Validator.destroy();
      parser.destroy();
    }
  }

  /** CSV başlığının beklenen kolonlarla eşleşmesini doğrular. */
  private validateHeader(fields: string[]): void {
    const isValid =
      fields.length === CSV_REQUIRED_HEADERS.length &&
      CSV_REQUIRED_HEADERS.every((header, index) => header === fields[index]);

    if (!isValid) {
      throw new Error('Invalid CSV headers');
    }
  }
}
