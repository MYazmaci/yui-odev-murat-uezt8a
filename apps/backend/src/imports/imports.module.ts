import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';

import { DatabaseModule } from '../database/database.module';
import { ImportsController } from './imports.controller';
import { ImportsService } from './imports.service';
import { CsvValidationService } from './services/csv-validation.service';
import { csvUploadOptions } from './config/upload.config';

// CSV aktarım modülünün bağımlılıklarını yapılandırır.
@Module({
  imports: [DatabaseModule, MulterModule.register(csvUploadOptions)],
  controllers: [ImportsController],
  providers: [ImportsService, CsvValidationService],
  exports: [ImportsService],
})
export class ImportsModule {}
