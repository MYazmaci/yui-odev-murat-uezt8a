import { Injectable, BadRequestException } from '@nestjs/common';

import { createReadStream } from 'node:fs';
import { parse } from 'csv-parse/sync';

import {
  CSV_REQUIRED_HEADERS,
  CSV_MAX_HEADER_SIZE,
} from '../constants/csv.constants';

@Injectable()
export class CsvValidationService {
  /** CSV dosyasının zorunlu kolonlarını ve sıralamasını doğrular. */
  async validateHeaders(filePath: string): Promise<void> {
    const header = await this.readHeader(filePath);

    let records: string[][];

    try {
      records = parse(header, {
        bom: true,
        trim: true,
      }) as string[][];
    } catch {
      throw new BadRequestException('Invalid CSV header format');
    }

    const headers = records[0] ?? [];

    // CSV kolon sayısını ve sıralamasını kontrol eder.
    const isValid =
      headers.length === CSV_REQUIRED_HEADERS.length &&
      CSV_REQUIRED_HEADERS.every(
        (expectedHeader, index) => headers[index] === expectedHeader,
      );

    if (!isValid) {
      throw new BadRequestException(
        `Invalid CSV headers. Expected: ${CSV_REQUIRED_HEADERS.join(', ')}`,
      );
    }
  }

  /** Dosyanın tamamını belleğe almadan ilk başlık satırını okur. */
  private async readHeader(filePath: string): Promise<string> {
    const chunks: Buffer[] = [];

    const stream = createReadStream(filePath, {
      start: 0,
      end: CSV_MAX_HEADER_SIZE,
    });

    // Yalnızca sınırlandırılmış dosya başlangıcını okur.
    for await (const chunk of stream) {
      chunks.push(Buffer.from(chunk));
    }

    const buffer = Buffer.concat(chunks);

    if (buffer.length === 0) {
      throw new BadRequestException('CSV file is empty');
    }

    // İlk satırın bittiği konumu bulur.
    const lineEnd = buffer.indexOf(0x0a);

    const headerBuffer = lineEnd === -1 ? buffer : buffer.subarray(0, lineEnd);

    if (headerBuffer.length > CSV_MAX_HEADER_SIZE) {
      throw new BadRequestException('CSV header is too large');
    }

    // Başlığın geçerli UTF-8 formatında olduğunu doğrular.
    try {
      return new TextDecoder('utf-8', {
        fatal: true,
      })
        .decode(headerBuffer)
        .trimEnd();
    } catch {
      throw new BadRequestException('CSV must use UTF-8 encoding');
    }
  }
}
