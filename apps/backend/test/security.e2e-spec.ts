import { Controller, Get, INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { setTimeout as delay } from 'node:timers/promises';

import { AppModule } from '../src/app.module';
import { configureHttpSecurity } from '../src/common/config/http-security.config';
import { ImportReportService } from '../src/imports/services/import-report.service';

// Yalnızca test ortamında kullanılan hata simülasyonu.
@Controller('__test/security')
class SecurityTestController {
  /** Beklenmeyen sunucu hatası oluşturur. */
  @Get('failure')
  simulateFailure(): never {
    throw new Error('SECRET_DATABASE_CONNECTION_INFORMATION');
  }
}

describe('Application Security (e2e)', () => {
  let app: INestApplication;
  let baseUrl: string;

  /** Güvenlik ayarlarıyla birlikte test uygulamasını başlatır. */
  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [SecurityTestController],
    }).compile();

    app = moduleRef.createNestApplication();

    configureHttpSecurity(app);

    await app.listen(0, '127.0.0.1');

    baseUrl = await app.getUrl();
  });

  /** Test uygulamasının kaynaklarını kapatır. */
  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  /** HTTP güvenlik başlıklarını ve benzersiz request ID'leri doğrular. */
  it('should expose security headers and unique request IDs', async () => {
    const first = await fetch(`${baseUrl}/health`);

    const second = await fetch(`${baseUrl}/health`);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);

    expect(first.headers.get('x-content-type-options')).toBe('nosniff');

    expect(first.headers.get('x-frame-options')).toBe('SAMEORIGIN');

    expect(first.headers.get('content-security-policy')).toBeTruthy();

    expect(first.headers.get('x-powered-by')).toBeNull();

    const firstId = first.headers.get('x-request-id');

    const secondId = second.headers.get('x-request-id');

    expect(firstId).toMatch(/^[0-9a-f-]{36}$/i);

    expect(secondId).toMatch(/^[0-9a-f-]{36}$/i);

    expect(firstId).not.toBe(secondId);

    await first.text();
    await second.text();
  });

  /** İzin verilen ve verilmeyen CORS kaynaklarını doğrular. */
  it('should enforce configured CORS origins', async () => {
    const allowed = await fetch(`${baseUrl}/health`, {
      headers: {
        Origin: 'http://localhost:5173',
      },
    });

    expect(allowed.headers.get('access-control-allow-origin')).toBe(
      'http://localhost:5173',
    );

    const denied = await fetch(`${baseUrl}/health`, {
      headers: {
        Origin: 'https://unknown.example',
      },
    });

    expect(denied.headers.get('access-control-allow-origin')).toBeNull();

    await allowed.text();
    await denied.text();
  });

  /** Standart istemci hata yanıtlarını doğrular. */
  it('should return standardized client errors', async () => {
    const cases = [
      {
        path: '/imports/invalid-id',
        status: 400,
      },
      {
        path: `/imports/${randomUUID()}`,
        status: 404,
      },
    ];

    for (const testCase of cases) {
      const response = await fetch(`${baseUrl}${testCase.path}`);

      expect(response.status).toBe(testCase.status);

      const body = await response.json();

      expect(body).toMatchObject({
        statusCode: testCase.status,
        message: expect.any(String),
        error: expect.any(String),
        requestId: response.headers.get('x-request-id'),
        timestamp: expect.any(String),
      });

      expect(body).not.toHaveProperty('stack');
    }
  });

  /** Sunucu hatalarında hassas bilgilerin gizlendiğini doğrular. */
  it('should sanitize unexpected server errors', async () => {
    const response = await fetch(`${baseUrl}/__test/security/failure`);

    expect(response.status).toBe(500);

    const body = await response.json();

    expect(body).toMatchObject({
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'Internal Server Error',
      requestId: response.headers.get('x-request-id'),
    });

    expect(JSON.stringify(body)).not.toContain(
      'SECRET_DATABASE_CONNECTION_INFORMATION',
    );

    expect(body).not.toHaveProperty('stack');
  });

  /** Güvenlik katmanından sonra readiness yanıtını doğrular. */
  it('should preserve readiness response', async () => {
    const response = await fetch(`${baseUrl}/health/ready`);

    expect(response.status).toBe(200);

    expect(await response.json()).toMatchObject({
      status: 'ok',
      services: {
        postgres: 'up',
        redis: 'up',
      },
    });
  });

  /** Güvensiz dosyaları ve upload istek limitini doğrular. */
  it('should validate uploads and enforce rate limits', async () => {
    const invalidExtension = new FormData();

    invalidExtension.append(
      'file',
      new Blob(['invalid content']),
      'invalid.exe',
    );

    const extensionResponse = await fetch(`${baseUrl}/imports/upload`, {
      method: 'POST',
      body: invalidExtension,
    });

    expect(extensionResponse.status).toBe(400);
    await extensionResponse.text();

    const invalidHeader = new FormData();

    invalidHeader.append(
      'file',
      new Blob(['invalid,header\n1,2']),
      'invalid.csv',
    );

    const headerResponse = await fetch(`${baseUrl}/imports/upload`, {
      method: 'POST',
      body: invalidHeader,
    });

    expect(headerResponse.status).toBe(400);
    await headerResponse.text();

    // İlk iki istek dahil toplam 20 istek gönderilir.
    for (let i = 0; i < 18; i++) {
      const response = await fetch(`${baseUrl}/imports/upload`, {
        method: 'POST',
      });

      expect(response.status).toBe(400);
      await response.text();
    }

    // 21. istek rate limit nedeniyle reddedilmelidir.
    const blocked = await fetch(`${baseUrl}/imports/upload`, {
      method: 'POST',
    });

    expect(blocked.status).toBe(429);

    expect(await blocked.json()).toMatchObject({
      statusCode: 429,
      requestId: blocked.headers.get('x-request-id'),
    });
  });

  /** İstemci bağlantısı kesildiğinde export stream'ini temizler. */
  it('should clean up export streams on client disconnect', async () => {
    const service = app.get(ImportReportService);

    let generatorClosed = false;

    // Uzun süren CSV üretimini kontrollü biçimde simüle eder.
    async function* generateCsv() {
      try {
        yield 'Row Number,Error Type\n';

        while (true) {
          await delay(10);

          yield '2,validation\n';
        }
      } finally {
        generatorClosed = true;
      }
    }

    const stream = Readable.from(generateCsv(), {
      objectMode: false,
      highWaterMark: 16,
    });

    const closed = new Promise<void>((resolve) => {
      stream.once('close', resolve);
    });

    const spy = jest
      .spyOn(service, 'exportErrors')
      .mockResolvedValueOnce(stream);

    const abortController = new AbortController();

    try {
      const response = await fetch(
        `${baseUrl}/imports/${randomUUID()}/errors/export`,
        {
          signal: abortController.signal,
        },
      );

      expect(response.status).toBe(200);

      expect(response.headers.get('cache-control')).toBe('no-store');

      const reader = response.body!.getReader();

      const firstChunk = await reader.read();

      expect(firstChunk.done).toBe(false);

      // Kullanıcı indirme tamamlanmadan bağlantıyı kapatır.
      abortController.abort();

      await closed;

      expect(stream.destroyed).toBe(true);
      expect(generatorClosed).toBe(true);
    } finally {
      abortController.abort();
      stream.destroy();
      spy.mockRestore();
    }
  });
});
