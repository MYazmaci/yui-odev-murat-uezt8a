import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';

import type { Request, Response } from 'express';

import { randomUUID } from 'node:crypto';
import { STATUS_CODES } from 'node:http';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  /** Uygulama hatalarını standart ve güvenli HTTP yanıtlarına dönüştürür. */
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();

    const request = context.getRequest<Request>();
    const response = context.getResponse<Response>();

    // Yanıt gönderilmeye başlandıysa yeni JSON yanıtı oluşturmaz.
    if (response.headersSent || response.destroyed) {
      if (!response.destroyed) {
        response.destroy();
      }

      return;
    }

    const requestId = response.locals.requestId ?? randomUUID();

    response.setHeader('X-Request-ID', requestId);

    const statusCode =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const payload =
      exception instanceof HttpException ? exception.getResponse() : null;

    // Readiness endpoint'inin mevcut servis bilgilerini korur.
    if (
      statusCode === HttpStatus.SERVICE_UNAVAILABLE &&
      request.path.replace(/\/+$/, '') === '/health/ready' &&
      payload !== null &&
      typeof payload === 'object'
    ) {
      response.status(statusCode).json(payload);
      return;
    }

    let message: string | string[] =
      STATUS_CODES[statusCode] ?? 'Request failed';

    // Bilinen istemci hatalarının açıklamalarını korur.
    if (statusCode < 500 && payload !== null) {
      if (typeof payload === 'string') {
        message = payload;
      } else if (typeof payload === 'object' && 'message' in payload) {
        const value = payload.message;

        if (typeof value === 'string') {
          message = value;
        } else if (
          Array.isArray(value) &&
          value.every((item) => typeof item === 'string')
        ) {
          message = value;
        }
      }
    }

    // Sunucu hatalarının teknik detaylarını dışarıya açmaz.
    if (statusCode >= 500) {
      this.logger.error(
        JSON.stringify({
          requestId,
          method: request.method,
          statusCode,
        }),
      );
    }

    response.status(statusCode).json({
      statusCode,
      error: STATUS_CODES[statusCode] ?? 'Error',
      message,
      requestId,
      timestamp: new Date().toISOString(),
    });
  }
}
