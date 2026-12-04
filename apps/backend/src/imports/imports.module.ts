import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';

import { DatabaseModule } from '../database/database.module';
import { QueueModule } from '../queue/queue.module';

import { ImportsController } from './imports.controller';
import { ImportsService } from './imports.service';

import { CsvValidationService } from './services/csv-validation.service';

import { csvUploadOptions } from './config/upload.config';

import { CsvReaderService } from './services/csv-reader.service';

import { CustomerValidationService } from './services/customer-validation.service';

import { CustomerBatchService } from './services/customer-batch.service';

import { ImportProcessingService } from './services/import-processing.service';

// CSV aktarım modülünün bağımlılıklarını yapılandırır.
@Module({
  imports: [
    DatabaseModule,
    QueueModule,
    MulterModule.register(csvUploadOptions),
  ],

  controllers: [ImportsController],

  providers: [
    ImportsService,
    CsvValidationService,
    CsvReaderService,
    CustomerValidationService,
    CustomerBatchService,
    ImportProcessingService,
  ],

  exports: [
    ImportsService,
    CsvReaderService,
    CustomerValidationService,
    CustomerBatchService,
    ImportProcessingService,
  ],
})
export class ImportsModule {}
