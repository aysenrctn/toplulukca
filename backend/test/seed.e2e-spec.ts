import { runSeed, SAMPLE_COMMUNITIES } from '../src/database/seed/seed.js';
import { PasswordService } from '../src/modules/auth/password.service.js';
import { Community } from '../src/modules/communities/entities/community.entity.js';
import { ALL_COMMUNITY_PERMISSIONS } from '../src/modules/memberships/community-permission.js';
import { AdminPermission } from '../src/modules/memberships/entities/admin-permission.entity.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from '../src/modules/memberships/entities/membership.entity.js';
import { User } from '../src/modules/users/entities/user.entity.js';
import { truncateAllTables } from './utils/database.js';
import { createCommunity, createUser } from './utils/factories.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

describe('seed (başlangıç verisi)', () => {
  let testApp: TestApp;
  const passwords = new PasswordService();
  const options = {
    adminEmail: 'Platform.Yonetici@Example.com',
    adminPassword: 'seed-sifresi-123',
    adminName: 'Platform Yöneticisi',
    sampleData: true,
  };

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  beforeEach(async () => {
    await truncateAllTables(testApp.dataSource);
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  it('platform yöneticisini ve yöneticisiyle birlikte iki örnek topluluğu oluşturur', async () => {
    const result = await runSeed(testApp.dataSource, passwords, options);

    expect(result).toEqual({
      admin: 'created',
      createdCommunities: ['yazilim-bilisim', 'denizcilik'],
      skippedCommunities: [],
    });

    const admin = await testApp.dataSource
      .getRepository(User)
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: 'platform.yonetici@example.com' })
      .getOneOrFail();
    expect(admin.isPlatformAdmin).toBe(true);
    expect(admin.emailVerifiedAt).not.toBeNull();
    expect(
      await passwords.verify(admin.passwordHash as string, 'seed-sifresi-123'),
    ).toBe(true);

    const communities = await testApp.dataSource
      .getRepository(Community)
      .find({ order: { slug: 'ASC' } });
    expect(communities.map((community) => community.slug)).toEqual([
      'denizcilik',
      'yazilim-bilisim',
    ]);
    const software = communities.find(
      (community) => community.slug === 'yazilim-bilisim',
    );
    expect(software?.searchText).toBe(
      'yazilim ve bilisim kulubu balikesir teknoloji',
    );

    const memberships = await testApp.dataSource
      .getRepository(Membership)
      .findBy({ userId: admin.id });
    expect(memberships).toHaveLength(SAMPLE_COMMUNITIES.length);
    for (const membership of memberships) {
      expect(membership.role).toBe(MembershipRole.Admin);
      expect(membership.status).toBe(MembershipStatus.Approved);
    }
  });

  it('örnek toplulukların yöneticisi 5 iznin hepsiyle başlar; izni platform vermiş sayılır', async () => {
    await runSeed(testApp.dataSource, passwords, options);

    const memberships = await testApp.dataSource
      .getRepository(Membership)
      .find();
    expect(memberships).toHaveLength(SAMPLE_COMMUNITIES.length);

    for (const membership of memberships) {
      const permissions = await testApp.dataSource
        .getRepository(AdminPermission)
        .findBy({ membershipId: membership.id });
      expect(permissions.map((row) => row.permission).sort()).toEqual(
        [...ALL_COMMUNITY_PERMISSIONS].sort(),
      );
      // granted_by boş: yalnızca platform yöneticisi geri alabilir (plan 3.4).
      expect(permissions.every((row) => row.grantedById === null)).toBe(true);
    }
  });

  it('ikinci kez çalışınca hiçbir şeyi çoğaltmaz ya da değiştirmez', async () => {
    await runSeed(testApp.dataSource, passwords, options);
    const second = await runSeed(testApp.dataSource, passwords, {
      ...options,
      adminPassword: 'baska-bir-sifre-456',
    });

    expect(second).toEqual({
      admin: 'unchanged',
      createdCommunities: [],
      skippedCommunities: ['yazilim-bilisim', 'denizcilik'],
    });
    expect(await testApp.dataSource.getRepository(User).count()).toBe(1);
    expect(await testApp.dataSource.getRepository(Community).count()).toBe(2);
    expect(await testApp.dataSource.getRepository(Membership).count()).toBe(2);
    expect(
      await testApp.dataSource.getRepository(AdminPermission).count(),
    ).toBe(2 * ALL_COMMUNITY_PERMISSIONS.length);

    const admin = await testApp.dataSource
      .getRepository(User)
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .getOneOrFail();
    // İkinci çalıştırmadaki şifre var olan hesabı değiştirmez.
    expect(
      await passwords.verify(admin.passwordHash as string, 'seed-sifresi-123'),
    ).toBe(true);
  });

  it('kayıtlı kullanıcıyı şifresine dokunmadan platform yöneticisi yapar', async () => {
    const user = await createUser(testApp.dataSource, {
      email: 'platform.yonetici@example.com',
      passwordHash: 'kullanicinin-kendi-hashi',
      emailVerifiedAt: new Date(),
    });

    const result = await runSeed(testApp.dataSource, passwords, {
      ...options,
      adminPassword: undefined,
      sampleData: false,
    });

    expect(result.admin).toBe('promoted');
    const updated = await testApp.dataSource
      .getRepository(User)
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.id = :id', { id: user.id })
      .getOneOrFail();
    expect(updated.isPlatformAdmin).toBe(true);
    expect(updated.passwordHash).toBe('kullanicinin-kendi-hashi');
    expect(await testApp.dataSource.getRepository(Community).count()).toBe(0);
  });

  it('adresi doğrulanmamış kayıtlı hesabı yönetici yapmaz, hiçbir şey yazmaz', async () => {
    // Biri yöneticinin adresiyle önceden kayıt olmuş (şifreyi kendisi seçmiş) olabilir.
    const user = await createUser(testApp.dataSource, {
      email: 'platform.yonetici@example.com',
      emailVerifiedAt: null,
    });

    await expect(
      runSeed(testApp.dataSource, passwords, options),
    ).rejects.toThrow('doğrulanmamış');

    const unchanged = await testApp.dataSource
      .getRepository(User)
      .findOneByOrFail({ id: user.id });
    expect(unchanged.isPlatformAdmin).toBe(false);
    expect(await testApp.dataSource.getRepository(Community).count()).toBe(0);
  });

  it('geçersiz e-posta ya da ad verilirse hiçbir şey yazmadan hata verir', async () => {
    await expect(
      runSeed(testApp.dataSource, passwords, {
        ...options,
        adminEmail: 'adres-degil',
      }),
    ).rejects.toThrow('e-posta adresi geçersiz');
    await expect(
      runSeed(testApp.dataSource, passwords, {
        ...options,
        adminEmail: `${'a'.repeat(250)}@example.com`,
      }),
    ).rejects.toThrow('e-posta adresi geçersiz');
    await expect(
      runSeed(testApp.dataSource, passwords, { ...options, adminName: 'A' }),
    ).rejects.toThrow('SEED_PLATFORM_ADMIN_NAME');
    await expect(
      runSeed(testApp.dataSource, passwords, {
        ...options,
        adminName: 'Ad\nSoyad',
      }),
    ).rejects.toThrow('SEED_PLATFORM_ADMIN_NAME');

    expect(await testApp.dataSource.getRepository(User).count()).toBe(0);
  });

  it('kullanıcı yokken şifre verilmezse hiçbir şey yazmadan hata verir', async () => {
    await expect(
      runSeed(testApp.dataSource, passwords, {
        ...options,
        adminPassword: undefined,
      }),
    ).rejects.toThrow('SEED_PLATFORM_ADMIN_PASSWORD');

    expect(await testApp.dataSource.getRepository(User).count()).toBe(0);
    expect(await testApp.dataSource.getRepository(Community).count()).toBe(0);
  });

  it('slug’ı alınmış örnek topluluğu atlar, diğerini oluşturur', async () => {
    await createCommunity(testApp.dataSource, { slug: 'denizcilik' });

    const result = await runSeed(testApp.dataSource, passwords, options);

    expect(result.createdCommunities).toEqual(['yazilim-bilisim']);
    expect(result.skippedCommunities).toEqual(['denizcilik']);
  });
});
