import { DataSource } from 'typeorm';
import { migrations } from '../src/database/migrations/index.js';
import { buildDataSourceOptions } from '../src/database/typeorm.options.js';

/**
 * Migration'ların `down()` tarafı normalde hiç çalışmaz; bozuksa ancak ihtiyaç anında
 * fark edilir. Bu test bütün migration'ları geri alır, veritabanının boşaldığını
 * doğrular ve hepsini yeniden uygular. Test veritabanındaki veriyi siler; her test
 * dosyası kendi verisini kurduğu için sorun olmaz.
 */
describe("Migration'lar", () => {
  let dataSource: DataSource;

  beforeAll(async () => {
    dataSource = new DataSource(
      buildDataSourceOptions(process.env.DATABASE_URL_TEST as string),
    );
    await dataSource.initialize();
  });

  afterAll(async () => {
    // Test yarıda kalsa bile veritabanını sonraki dosyalar için hazır bırak.
    await dataSource.runMigrations({ transaction: 'each' });
    await dataSource.destroy();
  });

  it('hepsi geri alınıp yeniden uygulanabilir', async () => {
    for (let i = 0; i < migrations.length; i++) {
      await dataSource.undoLastMigration({ transaction: 'each' });
    }

    const tables: unknown[] = await dataSource.query(
      `SELECT tablename FROM pg_tables
       WHERE schemaname = 'public' AND tablename <> 'migrations'`,
    );
    const enums: unknown[] = await dataSource.query(
      `SELECT t.typname FROM pg_type t
       JOIN pg_namespace n ON n.oid = t.typnamespace
       WHERE n.nspname = 'public' AND t.typtype = 'e'`,
    );
    expect(tables).toEqual([]);
    expect(enums).toEqual([]);

    const executed = await dataSource.runMigrations({ transaction: 'each' });
    expect(executed).toHaveLength(migrations.length);

    const pending = await dataSource.driver.createSchemaBuilder().log();
    expect(pending.upQueries.map((query) => query.query)).toEqual([]);
  });
});
