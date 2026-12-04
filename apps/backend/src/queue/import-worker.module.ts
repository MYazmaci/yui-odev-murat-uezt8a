import { Module } from '@nestjs/common';

import { ImportsModule } from '../imports/imports.module';
import { QueueModule } from './queue.module';

import { ImportProcessor } from './processors/import.processor';

import { ImportDispatcherService } from './services/import-dispatcher.service';

/** Gerçek arka plan işleme servislerini etkinleştirir. */
@Module({
  imports: [QueueModule, ImportsModule],

  providers: [ImportProcessor, ImportDispatcherService],
})
export class ImportWorkerModule {}
