import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

const logger = new Logger('HTTP');

/** HTTP isteklerine benzersiz kimlik ekler ve işlem süresini kaydeder. */
export function requestContextMiddleware(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const requestId = randomUUID();
  const startedAt = performance.now();

  response.locals.requestId = requestId;

  response.setHeader('X-Request-ID', requestId);

  // Başarılı veya hatalı tamamlanan HTTP isteklerini kaydeder.
  response.once('finish', () => {
    const durationMs = Math.round(performance.now() - startedAt);

    logger.log(
      JSON.stringify({
        requestId,
        method: request.method,
        statusCode: response.statusCode,
        durationMs,
      }),
    );
  });

  // Tamamlanmadan kesilen bağlantıları kaydeder.
  response.once('close', () => {
    if (!response.writableFinished) {
      logger.warn(
        JSON.stringify({
          requestId,
          method: request.method,
          event: 'connection_closed',
          durationMs: Math.round(performance.now() - startedAt),
        }),
      );
    }
  });

  next();
}
