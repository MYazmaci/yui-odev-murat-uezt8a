import { INestApplication } from '@nestjs/common';
import helmet from 'helmet';

import { requestContextMiddleware } from '../middleware/request-context.middleware';

/** Uygulamanın ortak HTTP güvenlik ayarlarını yapılandırır. */
export function configureHttpSecurity(app: INestApplication): void {
  // HTTP güvenlik başlıklarını etkinleştirir.
  app.use(helmet());

  // Her HTTP isteğine benzersiz kimlik ekler.
  app.use(requestContextMiddleware);

  // Yalnızca izin verilen geliştirme ortamlarına CORS erişimi sağlar.
  app.enableCors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['X-Request-ID', 'Content-Disposition', 'Retry-After'],
    credentials: false,
    maxAge: 600,
  });
}
