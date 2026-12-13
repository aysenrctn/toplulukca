import { DataSource } from 'typeorm';
import { AddAdminPermissions1797170377421 } from '../src/database/migrations/1797170377421-AddAdminPermissions.js';
import { migrations } from '../src/database/migrations/index.js';
import { buildDataSourceOptions } from '../src/database/typeorm.options.js';
import {
  MembershipRole,
  MembershipStatus,
} from '../src/modules/memberships/entities/membership.entity.js';
import {
  createCommunity,
  createMembership,
  createUser,
} from './utils/factories.js';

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

  /**
   * İzin tablosu eklenmeden önce yönetici olanlar her şeyi yapabiliyordu. Migration
   * onlara bütün izinleri vermezse, canlıya alındığı anda mevcut yöneticiler panelde
   * hiçbir şey yapamaz hâle gelir. Migration doğrudan çalıştırılır; sonraki
   * migration'lar bu tabloya bağımlı hâle gelirse bu test ona göre güncellenir.
   */
  it('izin tablosu eklenirken mevcut yöneticiler bütün izinleri alır', async () => {
    const community = await createCommunity(dataSource);
    const admin = await createUser(dataSource);
    const member = await createUser(dataSource);
    const applicant = await createUser(dataSource);
    const adminMembership = await createMembership(
      dataSource,
      community.id,
      admin.id,
      { role: MembershipRole.Admin },
    );
    await createMembership(dataSource, community.id, member.id);
    await createMembership(dataSource, community.id, applicant.id, {
      status: MembershipStatus.Pending,
    });

    const migration = new AddAdminPermissions1797170377421();
    const queryRunner = dataSource.createQueryRunner();
    try {
      await migration.down(queryRunner);
      await migration.up(queryRunner);
    } finally {
      await queryRunner.release();
    }

    const rows: {
      membership_id: string;
      permission: string;
      granted_by: string | null;
    }[] = await dataSource.query(
      `SELECT membership_id, permission, granted_by FROM admin_permissions
       ORDER BY permission::text`,
    );
    expect(rows).toEqual(
      ['ADMINS', 'ANNOUNCEMENTS', 'COMMUNITY', 'EVENTS', 'MEMBERS'].map(
        (permission) => ({
          membership_id: adminMembership.id,
          permission,
          granted_by: null,
        }),
      ),
    );
  });
});
