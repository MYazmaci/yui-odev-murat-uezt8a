import { ApiProperty } from '@nestjs/swagger';

import {
  PaginationResponseDto,
} from '../../common/dto/pagination-response.dto';

import {
  ImportErrorResponseDto,
} from './import-error-response.dto';

export class PaginatedImportErrorsResponseDto {
  @ApiProperty({
    type: [ImportErrorResponseDto],
  })
  items!: ImportErrorResponseDto[];

  @ApiProperty({
    type: PaginationResponseDto,
  })
  pagination!: PaginationResponseDto;
}
