import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';

import { ConfigModule, ConfigService } from '@nestjs/config';

import { EnvironmentVariables } from '../config/env.validation';

import {
  IMPORT_QUEUE_NAME,
  IMPORT_JOB_ATTEMPTS,
  COMPLETED_JOB_RETENTION,
  FAILED_JOB_RETENTION,
} from './constants/queue.constants';

import { ImportQueueService } from './services/import-queue.service';

// Redis bağlantısını ve iş kuyruğunun ayarlarını yapılandırır.
@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],

      /** Ortam değişkenlerinden Redis bağlantı ayarlarını oluşturur. */
      useFactory: (configService: ConfigService<EnvironmentVariables>) => ({
        connection: {
          host: configService.getOrThrow('REDIS_HOST', { infer: true }),

          port: configService.getOrThrow('REDIS_PORT', { infer: true }),
        },
      }),
    }),

    BullModule.registerQueue({
      name: IMPORT_QUEUE_NAME,

      // Kuyruğa eklenen işler için varsayılan kurallar.
      defaultJobOptions: {
        attempts: IMPORT_JOB_ATTEMPTS,

        removeOnComplete: {
          age: COMPLETED_JOB_RETENTION,
          count: 1000,
        },

        removeOnFail: {
          age: FAILED_JOB_RETENTION,
          count: 5000,
        },
      },
    }),
  ],

  providers: [ImportQueueService],

  exports: [BullModule, ImportQueueService],
})
export class QueueModule {}
