import type { DataSourceOptions } from 'typeorm';
import { entities } from './entities.js';
import { migrations } from './migrations/index.js';
import { SnakeNamingStrategy } from './snake-naming.strategy.js';

/**
 * Uygulama, migration komutları ve testler aynı ayarı kullanır.
 * `synchronize` her ortamda kapalıdır: şema yalnızca migration ile değişir (plan 2.2).
 *
 * UUID'ler PostgreSQL 13+ ile gelen `gen_random_uuid()` ile üretilir; bu yüzden
 * ek eklenti (uuid-ossp) gerekmez ve TypeORM'un bağlanırken eklenti kurması kapatılır.
 */
export function buildDataSourceOptions(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities,
    migrations,
    synchronize: false,
    migrationsRun: false,
    namingStrategy: new SnakeNamingStrategy(),
    uuidExtension: 'pgcrypto',
    installExtensions: false,
  };
}
