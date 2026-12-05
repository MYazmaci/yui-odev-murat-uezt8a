import {
  Controller,
  DefaultValuePipe,
  Get,
  Logger,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Query,
  Res,
} from '@nestjs/common';

import type { Response } from 'express';
import { pipeline } from 'node:stream/promises';

import { ImportReportService } from './services/import-report.service';

@Controller('imports/:id')
export class ImportReportController {
  private readonly logger = new Logger(ImportReportController.name);
  constructor(private readonly importReportService: ImportReportService) {}

  /** Aktarıma ait hata kayıtlarını listeler. */
  @Get('errors')
  findErrors(
    @Param('id', new ParseUUIDPipe({ version: '4' }))
    id: string,

    @Query('page', new DefaultValuePipe(1), ParseIntPipe)
    page: number,

    @Query('limit', new DefaultValuePipe(20), ParseIntPipe)
    limit: number,

    @Query('errorType')
    errorType?: string,
  ) {
    return this.importReportService.findErrors(id, page, limit, errorType);
  }

  /** Aktarım özet raporunu döndürür. */
  @Get('summary')
  getSummary(
    @Param('id', new ParseUUIDPipe({ version: '4' }))
    id: string,
  ) {
    return this.importReportService.getSummary(id);
  }

  /** Hata kayıtlarını indirilebilir CSV dosyası olarak döndürür. */
  /** Hata raporunu stream olarak gönderir ve bağlantı kaynaklarını yönetir. */
  @Get('errors/export')
  async exportErrors(
    @Param('id', new ParseUUIDPipe({ version: '4' }))
    id: string,

    @Query('errorType')
    errorType: string | undefined,

    @Res()
    response: Response,
  ): Promise<void> {
    const stream = await this.importReportService.exportErrors(id, errorType);

    // Rapor hazırlanmadan bağlantı kapatılmış olabilir.
    if (response.destroyed) {
      stream.destroy();
      return;
    }

    response.setHeader('Content-Type', 'text/csv; charset=utf-8');

    response.setHeader(
      'Content-Disposition',
      `attachment; filename="import-${id}-errors.csv"`,
    );

    response.setHeader('Cache-Control', 'no-store');

    try {
      // Backpressure ve stream kaynaklarının temizlenmesini yönetir.
      await pipeline(stream, response);
    } catch {
      this.logger.warn(
        JSON.stringify({
          requestId: response.locals.requestId,
          importJobId: id,
          event: 'csv_export_interrupted',
        }),
      );

      if (!response.destroyed) {
        response.destroy();
      }
    }
  }
}
