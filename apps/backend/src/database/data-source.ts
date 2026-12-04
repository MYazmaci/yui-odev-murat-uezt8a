import 'reflect-metadata';

import { DataSource } from 'typeorm';
import { resolve, join } from 'node:path';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';

import { validateEnv } from '../config/env.validation';

import { ImportJob } from './entities/import-job.entity';
import { Customer } from './entities/customer.entity';
import { ImportError } from './entities/import-error.entity';

const envPath = resolve(process.cwd(), '../../.env');

if (existsSync(envPath)) {
  loadEnvFile(envPath);
}

const env = validateEnv(process.env);

export default new DataSource({
  type: 'postgres',

  host: env.DB_HOST,
  port: env.DB_PORT,
  username: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,

  entities: [ImportJob, Customer, ImportError],

  migrations: [join(__dirname, 'migrations', '*.js')],

  migrationsTableName: 'migrations',

  synchronize: false,
  migrationsRun: false,
  logging: false,
});
