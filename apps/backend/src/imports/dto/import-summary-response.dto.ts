import { ApiProperty, OmitType } from '@nestjs/swagger';

import { ImportResponseDto } from './import-response.dto';

export class ImportSummaryResponseDto extends OmitType(
  ImportResponseDto,
  ['fileSize', 'updatedAt'] as const,
) {
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 200,
  })
  rejectedRows!: number;

  @ApiProperty({
    type: Number,
    minimum: 0,
    maximum: 100,
    example: 98,
  })
  successRate!: number;

  @ApiProperty({
    type: Number,
    minimum: 0,
    maximum: 100,
    example: 1.5,
  })
  errorRate!: number;

  @ApiProperty({
    type: Number,
    minimum: 0,
    maximum: 100,
    example: 0.5,
  })
  duplicateRate!: number;
}
