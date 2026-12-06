import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),

  PORT: z.coerce.number().int().min(1).max(65535).default(3000),

  // Swagger erişimini environment üzerinden kontrol eder.
  SWAGGER_ENABLED: z.enum(['true', 'false']).default('false'),

  // PostgreSQL
  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().min(1).max(65535),
  DB_NAME: z.string().min(1),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),

  // Redis
  REDIS_HOST: z.string().min(1),
  REDIS_PORT: z.coerce.number().int().min(1).max(65535),
});

export type EnvironmentVariables = z.infer<typeof envSchema>;

// Environment değişkenlerini doğrular.
export function validateEnv(config: Record<string, unknown>) {
  return envSchema.parse(config);
}
