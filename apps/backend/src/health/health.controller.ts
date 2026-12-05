import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';

import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiServiceUnavailableResponse,
} from '@nestjs/swagger';

import { HealthService } from './health.service';

import { ReadinessResponseDto } from './dto/readiness-response.dto';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  /** PostgreSQL ve Redis servislerinin durumunu kontrol eder. */
  @Get('ready')
  @ApiOperation({
    summary: 'Check infrastructure readiness',
    description:
      'Checks PostgreSQL and Redis connectivity. ' +
      'Returns HTTP 503 if a required service is unavailable.',
  })
  @ApiOkResponse({
    description: 'All infrastructure services are available',
    type: ReadinessResponseDto,
  })
  @ApiServiceUnavailableResponse({
    description: 'One or more infrastructure services are unavailable',
    type: ReadinessResponseDto,
  })
  async checkReadiness() {
    const result = await this.healthService.checkReadiness();

    if (result.status !== 'ok') {
      throw new ServiceUnavailableException(result);
    }

    return result;
  }
}
