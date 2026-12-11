import { Client } from 'pg';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from '../../src/database/typeorm.options.js';

/**
 * Her e2e test dosyasından önce çalışır:
 * 1. Test veritabanı yoksa oluşturur (aynı PostgreSQL sunucusunda, ayrı veritabanı).
 * 2. Bekleyen migration'ları çalıştırır (yoksa hiçbir şey yapmaz). `synchronize` testte
 *    de kapalıdır; böylece migration'ların kendisi de sınanmış olur (plan 12.3).
 *
 * Not: Jest'in globalSetup dosyası ESM içe aktarmalarını çözemediği için bu iş
 * setupFilesAfterEnv üzerinden yapılır.
 */
beforeAll(async () => {
  const url = process.env.DATABASE_URL_TEST as string;
  await createDatabaseIfMissing(url);

  const dataSource = new DataSource(buildDataSourceOptions(url));
  await dataSource.initialize();
  try {
    await dataSource.runMigrations({ transaction: 'each' });
  } finally {
    await dataSource.destroy();
  }
});

async function createDatabaseIfMissing(url: string): Promise<void> {
  const databaseName = new URL(url).pathname.slice(1);

  const adminUrl = new URL(url);
  adminUrl.pathname = '/postgres';
  const client = new Client({ connectionString: adminUrl.toString() });
  await client.connect();
  try {
    const result = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [databaseName],
    );
    if (result.rowCount === 0) {
      // Veritabanı adı sorgu parametresi olamaz; ad loadTestEnv() içinde denetlendi.
      await client.query(
        `CREATE DATABASE "${databaseName.replace(/"/g, '""')}"`,
      );
    }
  } finally {
    await client.end();
  }
}
