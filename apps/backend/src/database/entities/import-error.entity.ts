import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
  Index,
  Check,
} from 'typeorm';

import { ImportJob } from './import-job.entity';
import { ImportErrorType } from '../enums/import-error-type.enum';

@Entity('import_errors')
@Unique('uq_import_errors_job_row', ['importJobId', 'rowNumber'])
@Index('idx_import_errors_job_type', ['importJobId', 'errorType'])
@Check('chk_import_errors_row_number', 'row_number >= 2')
export class ImportError {
  @PrimaryGeneratedColumn('increment', {
    type: 'bigint',
  })
  id!: string;

  @Column({
    name: 'import_job_id',
    type: 'uuid',
  })
  importJobId!: string;

  @ManyToOne(() => ImportJob, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'import_job_id',
  })
  importJob!: ImportJob;

  @Column({
    name: 'row_number',
    type: 'integer',
  })
  rowNumber!: number;

  @Column({
    name: 'error_type',
    type: 'enum',
    enum: ImportErrorType,
    enumName: 'import_error_type',
  })
  errorType!: ImportErrorType;

  @Column({
    name: 'error_reason',
    type: 'text',
  })
  errorReason!: string;

  @Column({
    name: 'raw_data',
    type: 'jsonb',
    nullable: true,
  })
  rawData!: Record<string, unknown> | null;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt!: Date;
}
