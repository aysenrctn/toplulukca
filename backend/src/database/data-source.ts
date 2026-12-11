import { existsSync } from 'node:fs';
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from './typeorm.options.js';

/**
 * TypeORM komut satırı (migration:run, migration:generate ...) bu dosyayı kullanır.
 * Derlenmiş hâli çalıştırılır: önce `npm run build`.
 */
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error('DATABASE_URL tanımlı değil (backend/.env dosyasına bakın).');
}

export default new DataSource(buildDataSourceOptions(url));
