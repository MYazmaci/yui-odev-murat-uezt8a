import {
  Controller,
  Post,
  Get,
  Param,
  Query,
  UploadedFile,
  UseInterceptors,
  ParseUUIDPipe,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';

import {
  ApiTags,
  ApiOperation,
  ApiConsumes,
  ApiBody,
  ApiQuery,
  ApiParam,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiResponse,
} from '@nestjs/swagger';

import { ImportsService } from './imports.service';

import {
  ApiErrorResponseDto,
} from '../common/dto/api-error-response.dto';

import {
  UploadCsvDto,
} from './dto/upload-csv.dto';

import {
  ImportResponseDto,
} from './dto/import-response.dto';

import {
  PaginatedImportsResponseDto,
} from './dto/paginated-imports-response.dto';

import {
  ImportStatisticsResponseDto,
} from './dto/import-statistics-response.dto';

@ApiTags('Imports')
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
@Controller('imports')
export class ImportsController {
  constructor(
    private readonly importsService: ImportsService,
  ) {}

  /** CSV dosyasını yükler ve yeni aktarım kaydı oluşturur. */
  @Post('upload')
  @Throttle({
    default: {
      limit: 20,
      ttl: 60_000,
    },
  })
  @ApiOperation({
    summary: 'Upload a customer CSV file',
    description:
      'Validates CSV headers and creates a pending import job. ' +
      'Customer records are processed asynchronously. ' +
      'Successful upload does not indicate completed processing.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    type: UploadCsvDto,
    required: true,
  })
  @ApiCreatedResponse({
    description: 'Import job created successfully',
    type: ImportResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Missing file, invalid extension or CSV headers',
    type: ApiErrorResponseDto,
  })
  @ApiResponse({
    status: 413,
    description: 'File size limit exceeded',
    type: ApiErrorResponseDto,
  })
  @UseInterceptors(FileInterceptor('file'))
  async upload(@UploadedFile() file?: Express.Multer.File) {
    return this.importsService.createImport(file);
  }

  /** Aktarım geçmişini sayfalama desteğiyle listeler. */
  @Get()
  @ApiOperation({
    summary: 'List import jobs',
    description:
      'Returns paginated import jobs ordered by upload date descending.',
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
  @ApiOkResponse({
    description: 'Paginated import jobs',
    type: PaginatedImportsResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Invalid pagination parameters',
    type: ApiErrorResponseDto,
  })
  async findAll(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe)
    page: number,

    @Query('limit', new DefaultValuePipe(20), ParseIntPipe)
    limit: number,
  ) {
    return this.importsService.findAll(page, limit);
  }

  /** Sistem genelindeki aktarım istatistiklerini getirir. */
  @Get('statistics')
  @ApiOperation({
    summary: 'Get global import statistics',
    description:
      'Aggregates import job counters without scanning customer records.',
  })
  @ApiOkResponse({
    description: 'Global import statistics',
    type: ImportStatisticsResponseDto,
  })
  async getStatistics() {
    return this.importsService.getStatistics();
  }

  /** Benzersiz aktarım numarasına göre işlem detayını getirir. */
  @Get(':id')
  @ApiOperation({
    summary: 'Get import job details',
    description:
      'Returns import metadata, processing status, counters and progress.',
  })
  @ApiParam({
    name: 'id',
    required: true,
    schema: {
      type: 'string',
      format: 'uuid',
    },
    description: 'Import job UUID v4',
    example: '723b089e-b0e8-4b9b-b166-90b576b63f71',
  })
  @ApiOkResponse({
    description: 'Import job details',
    type: ImportResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Invalid import UUID',
    type: ApiErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Import job not found',
    type: ApiErrorResponseDto,
  })
  async findOne(
    @Param('id', new ParseUUIDPipe({ version: '4' }))
    id: string,
  ) {
    return this.importsService.findOne(id);
  }
}
