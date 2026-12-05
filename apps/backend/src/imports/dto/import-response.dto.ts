import { ApiProperty } from '@nestjs/swagger';

import {
  ImportJobStatus,
} from '../../database/enums/import-job-status.enum';

import {
  ImportProgressDto,
} from './import-progress.dto';

export class ImportResponseDto {
  @ApiProperty({
    format: 'uuid',
    example: '723b089e-b0e8-4b9b-b166-90b576b63f71',
  })
  id!: string;

  @ApiProperty({
    example: 'customers-1000000.csv',
    maxLength: 255,
  })
  fileName!: string;

  @ApiProperty({
    type: String,
    example: '124000081',
    description: 'File size in bytes, represented as a string.',
  })
  fileSize!: string;

  @ApiProperty({
    enum: ImportJobStatus,
    enumName: 'ImportJobStatus',
    example: ImportJobStatus.COMPLETED,
  })
  status!: ImportJobStatus;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    minimum: 0,
    example: 1000000,
  })
  totalRows!: number | null;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 1000000,
  })
  processedRows!: number;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 1000000,
  })
  successRows!: number;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 0,
  })
  errorRows!: number;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 0,
  })
  duplicateRows!: number;

  @ApiProperty({
    type: String,
    format: 'date-time',
  })
  uploadedAt!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
  })
  startedAt!: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
  })
  completedAt!: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
  })
  updatedAt!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: null,
  })
  failureReason!: string | null;

  @ApiProperty({
    type: ImportProgressDto,
  })
  progress!: ImportProgressDto;
}
