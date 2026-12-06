import { ApiProperty } from '@nestjs/swagger';

export class HealthResponseDto {
  @ApiProperty({
    enum: ['ok'],
    example: 'ok',
  })
  status!: 'ok';

  @ApiProperty({
    example: 'YUI DataFlow',
  })
  application!: string;

  @ApiProperty({
    example: '1.0.2',
  })
  version!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-12-05T12:00:00.000Z',
  })
  timestamp!: string;
}
