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

import { ImportsService } from './imports.service';

import { Throttle } from '@nestjs/throttler';

@Controller('imports')
export class ImportsController {
  constructor(private readonly importsService: ImportsService) {}

  /** CSV dosyasını yükler ve yeni aktarım kaydı oluşturur. */
  @Post('upload')
  @Throttle({
    default: {
      limit: 20,
      ttl: 60_000,
    },
  })
  @UseInterceptors(FileInterceptor('file'))
  async upload(@UploadedFile() file?: Express.Multer.File) {
    return this.importsService.createImport(file);
  }

  /** Aktarım geçmişini sayfalama desteğiyle listeler. */
  @Get()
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
  async getStatistics() {
    return this.importsService.getStatistics();
  }

  /** Benzersiz aktarım numarasına göre işlem detayını getirir. */
  @Get(':id')
  async findOne(
    @Param('id', new ParseUUIDPipe({ version: '4' }))
    id: string,
  ) {
    return this.importsService.findOne(id);
  }
}
