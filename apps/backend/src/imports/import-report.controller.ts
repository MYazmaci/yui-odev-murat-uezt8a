import {
  Controller,
  DefaultValuePipe,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Query,
  StreamableFile,
} from '@nestjs/common';

import { ImportReportService } from './services/import-report.service';

@Controller('imports/:id')
export class ImportReportController {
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
  @Get('errors/export')
  async exportErrors(
    @Param('id', new ParseUUIDPipe({ version: '4' }))
    id: string,

    @Query('errorType')
    errorType?: string,
  ): Promise<StreamableFile> {
    const stream = await this.importReportService.exportErrors(id, errorType);

    return new StreamableFile(stream, {
      type: 'text/csv; charset=utf-8',
      disposition: `attachment; filename="import-${id}-errors.csv"`,
    });
  }
}
