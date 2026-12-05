import { ApiProperty } from '@nestjs/swagger';

export class ApiErrorResponseDto {
  @ApiProperty({
    example: 400,
  })
  statusCode!: number;

  @ApiProperty({
    example: 'Bad Request',
  })
  error!: string;

  @ApiProperty({
    oneOf: [
      {
        type: 'string',
      },
      {
        type: 'array',
        items: {
          type: 'string',
        },
      },
    ],
    example: 'CSV file is required',
  })
  message!: string | string[];

  @ApiProperty({
    format: 'uuid',
    example: '723b089e-b0e8-4b9b-b166-90b576b63f71',
  })
  requestId!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-12-05T12:00:00.000Z',
  })
  timestamp!: string;
}
