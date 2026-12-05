import { ApiProperty } from '@nestjs/swagger';

export class ImportProgressDto {
  @ApiProperty({
    type: Number,
    nullable: true,
    minimum: 0,
    maximum: 100,
    example: 100,
    description: 'Progress percentage when the total row count is known.',
  })
  percentage!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    minimum: 0,
    example: 110090,
  })
  elapsedMs!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    minimum: 0,
    example: 1214,
  })
  queueWaitMs!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    minimum: 0,
    example: 9083.48,
  })
  rowsPerSecond!: number | null;
}
