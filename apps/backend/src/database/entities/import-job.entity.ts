import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  Check,
} from 'typeorm';

import { ImportJobStatus } from '../enums/import-job-status.enum';

@Entity('import_jobs')
@Index('idx_import_jobs_status', ['status'])
@Index('idx_import_jobs_uploaded_at', ['uploadedAt'])
@Check(
  'chk_import_jobs_row_counts',
  `processed_rows >= 0
   AND success_rows >= 0
   AND error_rows >= 0
   AND duplicate_rows >= 0
   AND processed_rows =
       success_rows + error_rows + duplicate_rows`,
)
@Check(
  'chk_import_jobs_total_rows',
  'total_rows IS NULL OR total_rows >= processed_rows',
)
export class ImportJob {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'file_name',
    type: 'varchar',
    length: 255,
  })
  fileName!: string;

  @Column({
    name: 'storage_key',
    type: 'varchar',
    length: 255,
    unique: true,
  })
  storageKey!: string;

  @Column({
    name: 'file_size',
    type: 'bigint',
  })
  fileSize!: string;

  @Column({
    type: 'enum',
    enum: ImportJobStatus,
    enumName: 'import_job_status',
    default: ImportJobStatus.PENDING,
  })
  status!: ImportJobStatus;

  @Column({
    name: 'total_rows',
    type: 'integer',
    nullable: true,
  })
  totalRows!: number | null;

  @Column({
    name: 'processed_rows',
    type: 'integer',
    default: 0,
  })
  processedRows!: number;

  @Column({
    name: 'success_rows',
    type: 'integer',
    default: 0,
  })
  successRows!: number;

  @Column({
    name: 'error_rows',
    type: 'integer',
    default: 0,
  })
  errorRows!: number;

  @Column({
    name: 'duplicate_rows',
    type: 'integer',
    default: 0,
  })
  duplicateRows!: number;

  @Column({
    name: 'failure_reason',
    type: 'text',
    nullable: true,
  })
  failureReason!: string | null;

  @CreateDateColumn({
    name: 'uploaded_at',
    type: 'timestamptz',
  })
  uploadedAt!: Date;

  @Column({
    name: 'started_at',
    type: 'timestamptz',
    nullable: true,
  })
  startedAt!: Date | null;

  @Column({
    name: 'completed_at',
    type: 'timestamptz',
    nullable: true,
  })
  completedAt!: Date | null;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'timestamptz',
  })
  updatedAt!: Date;
}
