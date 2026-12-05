import type { INestApplication } from '@nestjs/common';

import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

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

  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('docs', app, document, {
    customSiteTitle: 'YUI DataFlow API Documentation',

    jsonDocumentUrl: 'docs/openapi.json',

    yamlDocumentUrl: 'docs/openapi.yaml',

    swaggerOptions: {
      displayRequestDuration: true,
      docExpansion: 'list',
      filter: true,
      tryItOutEnabled: false,
      persistAuthorization: false,
      validatorUrl: null,
    },
  });
}
