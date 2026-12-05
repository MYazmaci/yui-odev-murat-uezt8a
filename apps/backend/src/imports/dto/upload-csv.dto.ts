import { ApiProperty } from '@nestjs/swagger';

export class UploadCsvDto {
  @ApiProperty({
    type: 'string',
    format: 'binary',
    description:
      'CSV file containing customer records. ' +
      'Maximum file size: 512 MiB. ' +
      'Maximum supported data rows: 1,000,000.',
  })
  file!: unknown;
}
