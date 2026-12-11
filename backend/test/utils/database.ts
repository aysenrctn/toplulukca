import type { DataSource } from 'typeorm';

/**
 * Bütün uygulama tablolarını boşaltır (migration kayıtlarına dokunmaz).
 * Her test dosyası kendi verisini kurar; testler birbirine güvenmez (plan 12.3).
 */
export async function truncateAllTables(dataSource: DataSource): Promise<void> {
  const tables = dataSource.entityMetadatas
    .map((metadata) => `"${metadata.tableName}"`)
    .join(', ');
  await dataSource.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
}
