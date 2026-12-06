import type { INestApplication } from '@nestjs/common';

import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { translateOpenApiToTurkish } from './swagger-tr.translation';

/** OpenAPI dokümantasyonunu oluşturur ve yayınlar. */
export function configureSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('YUI DataFlow API')
    .setDescription(
      'High-volume customer data import and processing API. ' +
        'Supports asynchronous CSV processing, validation, ' +
        'duplicate detection, progress tracking, ' +
        'statistics and streaming error reports.',
    )
    .setVersion('1.0.0')
    .addTag('Application', 'Application information')
    .addTag('Health', 'Application and infrastructure health')
    .addTag('Imports', 'CSV upload and import management')
    .addTag('Reports', 'Import summaries and error reports')
    .build();

  const document = SwaggerModule.createDocument(app, config, { autoTagControllers: false });

  const turkishDocument = translateOpenApiToTurkish(document);

  // Daha özel yolları genel /docs yolundan önce kaydeder.
  for (const [path, spec, title] of [
    ['docs/tr', turkishDocument, 'YUI DataFlow API Dokümantasyonu'],
    ['docs/en', document, 'YUI DataFlow API Documentation'],
    ['docs', document, 'YUI DataFlow API Documentation'],
  ] as const) {
    SwaggerModule.setup(path, app, spec, {
      customSiteTitle: title,
      jsonDocumentUrl: `${path}/openapi.json`,
      yamlDocumentUrl: `${path}/openapi.yaml`,
      swaggerOptions: {
        displayRequestDuration: true,
        docExpansion: 'list',
        filter: true,
        tryItOutEnabled: false,
        supportedSubmitMethods: [],
        persistAuthorization: false,
        validatorUrl: null,
      },
    });
  }
}
