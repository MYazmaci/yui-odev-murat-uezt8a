import { Module } from '@nestjs/common';

import { AppModule } from './app.module';

import { ImportWorkerModule } from './queue/import-worker.module';

/** Normal uygulama çalışırken API ve worker modüllerini birleştirir. */
@Module({
  imports: [AppModule, ImportWorkerModule],
})
export class RuntimeModule {}
