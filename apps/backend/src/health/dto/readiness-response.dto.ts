import { ApiProperty } from '@nestjs/swagger';

export class InfrastructureStatusDto {
  @ApiProperty({
    enum: ['up', 'down'],
    example: 'up',
  })
  postgres!: 'up' | 'down';

  @ApiProperty({
    enum: ['up', 'down'],
    example: 'up',
  })
  redis!: 'up' | 'down';
}

export class ReadinessResponseDto {
  @ApiProperty({
    enum: ['ok', 'unavailable'],
    example: 'ok',
  })
  status!: 'ok' | 'unavailable';

  @ApiProperty({
    type: InfrastructureStatusDto,
  })
  services!: InfrastructureStatusDto;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-12-05T12:00:00.000Z',
  })
  timestamp!: string;
}
