import { ApiProperty } from '@nestjs/swagger';

export class PaginationResponseDto {
  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: 100000,
    example: 1,
  })
  page!: number;

  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: 100,
    example: 20,
  })
  limit!: number;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 150,
  })
  total!: number;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 8,
  })
  totalPages!: number;
}
