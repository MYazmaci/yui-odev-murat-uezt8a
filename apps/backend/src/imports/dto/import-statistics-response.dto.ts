import { ApiProperty } from '@nestjs/swagger';

import type {
  ImportStatistics,
} from '../interfaces/import-statistics.interface';

export class ImportStatisticsResponseDto
  implements ImportStatistics
{
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 3,
  })
  totalImports!: number;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 0,
  })
  activeImports!: number;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 6,
  })
  processedRows!: number;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 2,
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
    example: 4,
  })
  duplicateRows!: number;
}
