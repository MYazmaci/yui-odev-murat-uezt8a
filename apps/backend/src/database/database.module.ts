import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ImportJob } from './entities/import-job.entity';
import { Customer } from './entities/customer.entity';
import { ImportError } from './entities/import-error.entity';

@Module({
  imports: [TypeOrmModule.forFeature([ImportJob, Customer, ImportError])],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
