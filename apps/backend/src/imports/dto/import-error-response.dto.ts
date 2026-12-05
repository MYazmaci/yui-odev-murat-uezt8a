import { ApiProperty } from '@nestjs/swagger';

export class ImportErrorResponseDto {
  @ApiProperty({
    type: String,
    example: '39',
    description: 'Database identifier represented as a string.',
  })
  id!: string;

  @ApiProperty({
    type: 'integer',
    minimum: 2,
    example: 2,
    description: 'CSV record number including the header row.',
  })
  rowNumber!: number;

  @ApiProperty({
    type: String,
    enum: ['validation', 'duplicate'],
    example: 'duplicate',
  })
  errorType!: 'validation' | 'duplicate';

  @ApiProperty({
    example: 'Customer ID or National ID already exists',
  })
  errorReason!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-12-05T12:00:00.000Z',
  })
  createdAt!: string;
}
