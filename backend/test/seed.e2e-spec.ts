import request from 'supertest';
import { runSeed, SAMPLE_COMMUNITIES } from '../src/database/seed/seed.js';
import {
  sampleEmail,
  type SampleUserKey,
} from '../src/database/seed/sample-content.js';
import { Announcement } from '../src/modules/announcements/entities/announcement.entity.js';
import type { Paginated } from '../src/common/utils/paginate.js';
import type { EventResponse } from '../src/modules/events/dto/event-responses.dto.js';
import { Event } from '../src/modules/events/entities/event.entity.js';
import {
  Notification,
  NotificationEmailStatus,
} from '../src/modules/notifications/entities/notification.entity.js';
import { EventRegistration } from '../src/modules/registrations/entities/event-registration.entity.js';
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
import { sessionCookie } from './utils/auth.js';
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
    samplePassword: 'ornek-sifresi-123',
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

  const countRows = async () => ({
    users: await testApp.dataSource.getRepository(User).count(),
    communities: await testApp.dataSource.getRepository(Community).count(),
    memberships: await testApp.dataSource.getRepository(Membership).count(),
    permissions: await testApp.dataSource
      .getRepository(AdminPermission)
      .count(),
    events: await testApp.dataSource.getRepository(Event).count(),
    registrations: await testApp.dataSource
      .getRepository(EventRegistration)
      .count(),
    announcements: await testApp.dataSource.getRepository(Announcement).count(),
    notifications: await testApp.dataSource.getRepository(Notification).count(),
  });

  it('platform yöneticisini ve yöneticisiyle birlikte iki örnek topluluğu oluşturur', async () => {
    const result = await runSeed(testApp.dataSource, passwords, options);

    expect(result).toEqual({
      admin: 'created',
      createdCommunities: ['yazilim-bilisim', 'denizcilik'],
      skippedCommunities: [],
      filledCommunities: ['yazilim-bilisim', 'denizcilik'],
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
      .findBy({ user: { email: 'platform.yonetici@example.com' } });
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
    const before = await countRows();
    const second = await runSeed(testApp.dataSource, passwords, {
      ...options,
      adminPassword: 'baska-bir-sifre-456',
      samplePassword: undefined,
    });

    expect(second).toEqual({
      admin: 'unchanged',
      createdCommunities: [],
      skippedCommunities: ['yazilim-bilisim', 'denizcilik'],
      filledCommunities: [],
    });
    expect(await countRows()).toEqual(before);

    const admin = await testApp.dataSource
      .getRepository(User)
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: 'platform.yonetici@example.com' })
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
    // Gerçek bir topluluk olabilir: örnek içerik eklenmez.
    expect(result.filledCommunities).toEqual(['yazilim-bilisim']);
    expect(
      await testApp.dataSource
        .getRepository(Event)
        .countBy({ community: { slug: 'denizcilik' } }),
    ).toBe(0);
  });

  it('içerik gelmeden önce oluşturulmuş örnek topluluğu da doldurur', async () => {
    await runSeed(testApp.dataSource, passwords, options);
    const full = await countRows();
    // Eski seed: topluluklar ve yöneticileri var, içerik yok.
    await testApp.dataSource.query(
      'TRUNCATE events, announcements, notifications, event_registrations CASCADE',
    );
    await testApp.dataSource.query(
      `DELETE FROM users WHERE email LIKE '%@toplulukca.localhost'
         AND id NOT IN (SELECT user_id FROM memberships)`,
    );

    const result = await runSeed(testApp.dataSource, passwords, options);

    expect(result.createdCommunities).toEqual([]);
    expect(result.filledCommunities).toEqual(['yazilim-bilisim', 'denizcilik']);
    expect(await countRows()).toEqual(full);
  });

  it('örnek kişilerin şifresi verilmezse hiçbir şey yazmadan hata verir', async () => {
    await expect(
      runSeed(testApp.dataSource, passwords, {
        ...options,
        samplePassword: undefined,
      }),
    ).rejects.toThrow('SEED_SAMPLE_PASSWORD');

    expect(await testApp.dataSource.getRepository(User).count()).toBe(0);
    expect(await testApp.dataSource.getRepository(Community).count()).toBe(0);
  });

  describe('örnek içerik (KAN-44)', () => {
    const http = () => request(testApp.app.getHttpServer());
    const cookieOf = async (key: SampleUserKey) =>
      sessionCookie(
        testApp.app,
        await testApp.dataSource
          .getRepository(User)
          .findOneByOrFail({ email: sampleEmail(key) }),
      );
    const get = async <T>(path: string, cookie?: string) => {
      const call = http().get(`/api/v1${path}`);
      if (cookie) call.set('Cookie', cookie);
      return (await call.expect(200)).body as T;
    };

    beforeEach(async () => {
      await runSeed(testApp.dataSource, passwords, options);
    });

    it('örnek üye gerçek giriş ucundan ortak şifreyle girer', async () => {
      await http()
        .post('/api/v1/auth/login')
        .set('Origin', process.env.APP_URL ?? 'http://localhost:3001')
        .send({ email: sampleEmail('uye'), password: 'ornek-sifresi-123' })
        .expect(200);
    });

    it('etkinliklerin her durumu var: yaklaşan, dolu, kaydı kapanmış, üyelere özel, iptal, geçmiş, taslak', async () => {
      const cookie = await cookieOf('uye');
      const reasonOf = async (slug: string) =>
        (await get<EventResponse>(`/events/${slug}`, cookie)).viewer
          .blockedReason;

      expect(await reasonOf('git-atolyesi-ornek')).toBe('EVENT_FULL');
      expect(await reasonOf('hackathon-hazirlik-ornek')).toBe(
        'REGISTRATION_CLOSED',
      );
      expect(await reasonOf('acik-kaynak-katki-gunu-ornek')).toBe(
        'ALREADY_REGISTERED',
      );
      expect(await reasonOf('kod-inceleme-aksami-ornek')).toBeNull();
      expect(await reasonOf('robot-kodlama-ornek')).toBe('EVENT_CANCELLED');
      expect(await reasonOf('web-gelistirmeye-giris-ornek')).toBe('EVENT_PAST');
      await http().get('/api/v1/events/bahar-hackathonu-ornek').expect(404);

      const visitor = await get<EventResponse>(
        '/events/kod-inceleme-aksami-ornek',
      );
      expect(visitor.locationText).toBeNull();
    });

    it('kişi sayfaları dolu: üyelik, başvuru, kayıtlar, bildirimler', async () => {
      const cookie = await cookieOf('uye');
      type Page = Paginated<{ status: string }>;

      const memberships = await get<Page>('/me/memberships', cookie);
      expect(memberships.items.map((item) => item.status).sort()).toEqual([
        MembershipStatus.Approved,
        MembershipStatus.Pending,
      ]);
      const upcoming = await get<Page>('/me/registrations', cookie);
      expect(upcoming.meta.total).toBe(4);
      const past = await get<Page>('/me/registrations?when=past', cookie);
      expect(past.meta.total).toBe(2);
      const notifications = await get<Page>('/me/notifications', cookie);
      expect(notifications.meta.total).toBe(3);

      const visitor = await get<Page & { membersOnlyCount: number }>(
        '/communities/yazilim-bilisim/announcements',
      );
      expect(visitor.meta.total).toBe(2);
      expect(visitor.membersOnlyCount).toBe(1);
    });

    it('izinleri kısıtlı yönetici etkinlikleri yönetir, başvuruları göremez', async () => {
      const cookie = await cookieOf('etkinlik-yoneticisi');
      const events = await get<Paginated<unknown>>(
        '/manage/yazilim-bilisim/events',
        cookie,
      );
      expect(events.meta.total).toBe(8);
      await http()
        .get('/api/v1/manage/yazilim-bilisim/applications')
        .set('Cookie', cookie)
        .expect(403);
    });

    it('örnek bildirimler için e-posta gönderilmez', async () => {
      expect(
        await testApp.dataSource
          .getRepository(Notification)
          .countBy({ emailStatus: NotificationEmailStatus.Pending }),
      ).toBe(0);
    });
  });
});
