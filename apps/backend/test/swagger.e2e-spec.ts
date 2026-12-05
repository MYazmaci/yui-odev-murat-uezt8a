import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import request from 'supertest';

import { AppModule } from '../src/app.module';

import {
  configureHttpSecurity,
} from '../src/common/config/http-security.config';

import {
  configureSwagger,
} from '../src/common/config/swagger.config';

describe('Swagger API Documentation (e2e)', () => {
  let app: INestApplication;

  /** Test uygulamasını Swagger yapılandırmasıyla başlatır. */
  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    configureHttpSecurity(app);
    configureSwagger(app);

    await app.init();
  });

  /** Test uygulamasını ve bağlantılarını kapatır. */
  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  /** Güncel OpenAPI dokümanını HTTP üzerinden getirir. */
  async function getDocument() {
    const response = await request(app.getHttpServer())
      .get('/docs/openapi.json')
      .expect(200);

    return response.body;
  }

  /** TEST 1: Swagger arayüzünün yayınlandığını doğrular. */
  it('should serve Swagger UI', async () => {
    const response = await request(app.getHttpServer())
      .get('/docs')
      .expect(200);

    expect(response.text).toContain(
      'YUI DataFlow API Documentation',
    );
  });

  /** TEST 2: OpenAPI temel bilgilerini doğrular. */
  it('should expose valid OpenAPI metadata', async () => {
    const document = await getDocument();

    expect(document.info).toMatchObject({
      title: 'YUI DataFlow API',
      version: '1.0.0',
    });

    expect(document.openapi).toMatch(/^3\./);
  });

  /** TEST 3: Tüm endpoint ve açıklamaları kontrol eder. */
  it('should document all ten API endpoints', async () => {
    const document = await getDocument();

    const endpoints = [
      ['/', 'get'],
      ['/health', 'get'],
      ['/health/ready', 'get'],
      ['/imports/upload', 'post'],
      ['/imports', 'get'],
      ['/imports/statistics', 'get'],
      ['/imports/{id}', 'get'],
      ['/imports/{id}/errors', 'get'],
      ['/imports/{id}/summary', 'get'],
      ['/imports/{id}/errors/export', 'get'],
    ];

    expect(
      Object.keys(document.paths),
    ).toHaveLength(10);

    for (const [path, method] of endpoints) {
      const operation = document.paths[path]?.[method];

      expect(operation).toBeDefined();

      expect(operation.summary).toEqual(
        expect.any(String),
      );

      expect(operation.summary.length).toBeGreaterThan(0);

      expect(operation.responses).toBeDefined();
    }
  });

  /** TEST 4: Gerekli response modellerini doğrular. */
  it('should include all required OpenAPI schemas', async () => {
    const document = await getDocument();

    const expectedSchemas = [
      'HealthResponseDto',
      'InfrastructureStatusDto',
      'ReadinessResponseDto',
      'ApiErrorResponseDto',
      'UploadCsvDto',
      'ImportJobStatus',
      'ImportProgressDto',
      'ImportResponseDto',
      'PaginationResponseDto',
      'PaginatedImportsResponseDto',
      'ImportStatisticsResponseDto',
      'ImportErrorResponseDto',
      'PaginatedImportErrorsResponseDto',
      'ImportSummaryResponseDto',
    ];

    expect(
      Object.keys(document.components.schemas),
    ).toEqual(
      expect.arrayContaining(expectedSchemas),
    );
  });

  /** TEST 5: Multipart CSV yükleme sözleşmesini doğrular. */
  it('should document multipart CSV upload', async () => {
    const document = await getDocument();

    const operation =
      document.paths['/imports/upload'].post;

    expect(
      operation.requestBody.content['multipart/form-data'],
    ).toBeDefined();

    const schema =
      document.components.schemas.UploadCsvDto;

    expect(schema.properties.file).toMatchObject({
      type: 'string',
      format: 'binary',
    });

    expect(schema.required).toContain('file');

    for (const status of ['201', '400', '413', '429', '500']) {
      expect(operation.responses[status]).toBeDefined();
    }
  });

  /** TEST 6: Streaming CSV indirme sözleşmesini doğrular. */
  it('should document streaming CSV error export', async () => {
    const document = await getDocument();

    const operation =
      document.paths['/imports/{id}/errors/export'].get;

    const response = operation.responses['200'];

    expect(response.content['text/csv'].schema).toMatchObject({
      type: 'string',
      format: 'binary',
    });

    expect(
      response.headers['Content-Disposition'],
    ).toBeDefined();

    expect(operation.responses['400']).toBeDefined();
    expect(operation.responses['404']).toBeDefined();
  });
});
