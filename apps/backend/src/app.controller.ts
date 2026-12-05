import { Controller, Get } from '@nestjs/common';

import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiProduces,
} from '@nestjs/swagger';

import { AppService } from './app.service';

import { HealthResponseDto } from './health/dto/health-response.dto';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  /** Uygulamanın karşılama mesajını döndürür. */
  @Get()
  @ApiTags('Application')
  @ApiOperation({
    summary: 'Get application welcome message',
  })
  @ApiProduces('text/plain')
  @ApiOkResponse({
    description: 'Application welcome message',
    type: String,
  })
  getHello(): string {
    return this.appService.getHello();
  }

  /** Uygulamanın çalışır durumda olduğunu doğrular. */
  @Get('health')
  @ApiTags('Health')
  @ApiOperation({
    summary: 'Check application liveness',
    description:
      'Returns application status without checking ' +
      'external infrastructure dependencies.',
  })
  @ApiOkResponse({
    description: 'Application is running',
    type: HealthResponseDto,
  })
  getHealth() {
    return {
      status: 'ok',
      application: 'YUI DataFlow',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    };
  }
}
