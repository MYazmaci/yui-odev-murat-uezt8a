import { ApiProperty } from '@nestjs/swagger';

import {
  PaginationResponseDto,
} from '../../common/dto/pagination-response.dto';

import {
  ImportResponseDto,
} from './import-response.dto';

export class PaginatedImportsResponseDto {
  @ApiProperty({
    type: [ImportResponseDto],
  })
  items!: ImportResponseDto[];

  @ApiProperty({
    type: PaginationResponseDto,
  })
  pagination!: PaginationResponseDto;
}
