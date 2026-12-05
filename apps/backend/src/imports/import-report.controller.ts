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

import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiOkResponse,
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiResponse,
} from '@nestjs/swagger';

import type { Response } from 'express';
import { pipeline } from 'node:stream/promises';

import {
  ImportReportService,
} from './services/import-report.service';

import {
  ApiErrorResponseDto,
} from '../common/dto/api-error-response.dto';

import {
  ImportSummaryResponseDto,
} from './dto/import-summary-response.dto';

import {
  PaginatedImportErrorsResponseDto,
} from './dto/paginated-import-errors-response.dto';

@ApiTags('Reports')
@ApiResponse({
  status: 429,
  description: 'Too many requests',
  type: ApiErrorResponseDto,
})
@ApiResponse({
  status: 500,
  description: 'Internal server error',
  type: ApiErrorResponseDto,
})
@Controller('imports/:id')
export class ImportReportController {
  private readonly logger = new Logger(
    ImportReportController.name,
  );

  constructor(
    private readonly importReportService: ImportReportService,
  ) {}

  /** Aktarıma ait hata kayıtlarını listeler. */
  @Get('errors')
  @ApiOperation({
    summary: 'List import error records',
    description:
      'Returns validation and duplicate errors ' +
      'with server-side pagination and optional filtering.',
  })
  @ApiParam({
    name: 'id',
    required: true,
    schema: {
      type: 'string',
      format: 'uuid',
    },
    description: 'Import job UUID v4',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    schema: {
      type: 'integer',
      minimum: 1,
      maximum: 100000,
      default: 1,
    },
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    schema: {
      type: 'integer',
      minimum: 1,
      maximum: 100,
      default: 20,
    },
  })
  @ApiQuery({
    name: 'errorType',
    required: false,
    enum: ['validation', 'duplicate'],
    description: 'Filter records by error category',
  })
  @ApiOkResponse({
    description: 'Paginated import error records',
    type: PaginatedImportErrorsResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Invalid UUID, pagination or error type',
    type: ApiErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Import job not found',
    type: ApiErrorResponseDto,
  })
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
    return this.importReportService.findErrors(
      id,
      page,
      limit,
      errorType,
    );
  }

  /** Aktarım özet raporunu döndürür. */
  @Get('summary')
  @ApiOperation({
    summary: 'Get import summary report',
    description:
      'Returns processing counters, rejected row count, ' +
      'success rates, error rates and performance metrics.',
  })
  @ApiParam({
    name: 'id',
    required: true,
    schema: {
      type: 'string',
      format: 'uuid',
    },
    description: 'Import job UUID v4',
  })
  @ApiOkResponse({
    description: 'Import summary report',
    type: ImportSummaryResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Invalid import UUID',
    type: ApiErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Import job not found',
    type: ApiErrorResponseDto,
  })
  getSummary(
    @Param('id', new ParseUUIDPipe({ version: '4' }))
    id: string,
  ) {
    return this.importReportService.getSummary(id);
  }

  /** Hata raporunu stream olarak gönderir ve bağlantı kaynaklarını yönetir. */
  @Get('errors/export')
  @ApiOperation({
    summary: 'Download import error report as CSV',
    description:
      'Streams error records using bounded batches ' +
      'and supports optional error category filtering. ' +
      'The CSV file is not buffered entirely in application memory.',
  })
  @ApiParam({
    name: 'id',
    required: true,
    schema: {
      type: 'string',
      format: 'uuid',
    },
    description: 'Import job UUID v4',
  })
  @ApiQuery({
    name: 'errorType',
    required: false,
    enum: ['validation', 'duplicate'],
  })
  @ApiOkResponse({
    description: 'Downloadable CSV error report',
    headers: {
      'Content-Disposition': {
        description: 'CSV attachment filename',
        schema: {
          type: 'string',
        },
      },
    },
    content: {
      'text/csv': {
        schema: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Invalid UUID or error type',
    type: ApiErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Import job not found',
    type: ApiErrorResponseDto,
  })
  async exportErrors(
    @Param('id', new ParseUUIDPipe({ version: '4' }))
    id: string,

    @Query('errorType')
    errorType: string | undefined,

    @Res()
    response: Response,
  ): Promise<void> {
    const stream =
      await this.importReportService.exportErrors(
        id,
        errorType,
      );

    // Rapor hazırlanmadan bağlantı kapatılmış olabilir.
    if (response.destroyed) {
      stream.destroy();
      return;
    }

    response.setHeader(
      'Content-Type',
      'text/csv; charset=utf-8',
    );

    response.setHeader(
      'Content-Disposition',
      `attachment; filename="import-${id}-errors.csv"`,
    );

    response.setHeader(
      'Cache-Control',
      'no-store',
    );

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
