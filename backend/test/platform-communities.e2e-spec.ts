import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { BRAND_COLORS } from '../src/modules/communities/brand-colors.js';
import { Community } from '../src/modules/communities/entities/community.entity.js';
import { ALL_COMMUNITY_PERMISSIONS } from '../src/modules/memberships/community-permission.js';
import { AdminPermission } from '../src/modules/memberships/entities/admin-permission.entity.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from '../src/modules/memberships/entities/membership.entity.js';
import {
  Notification,
  NotificationType,
} from '../src/modules/notifications/entities/notification.entity.js';
import type {
  PlatformCommunityListResponse,
  PlatformCommunityResponse,
} from '../src/modules/platform/dto/platform-community-responses.dto.js';
import type { User } from '../src/modules/users/entities/user.entity.js';
import { sessionCookie } from './utils/auth.js';
import { truncateAllTables } from './utils/database.js';
import {
  createAdmin,
  createCommunity,
  createMembership,
  createUser,
} from './utils/factories.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

const BASE = '/api/v1/platform/communities';
const ORIGIN = 'http://localhost:3001';
/** Platformun atadığı yöneticinin yanıttaki izinleri. */
const ALL_GRANTS = ALL_COMMUNITY_PERMISSIONS.map((permission) => ({
  permission,
  source: 'PLATFORM',
}));

describe('/platform/communities (platform yöneticisi)', () => {
  let testApp: TestApp;
  let platformAdmin: User;
  let platformCookie: string;
  const ds = () => testApp.dataSource;
  const http = () => request(testApp.app.getHttpServer());

  const send = (
    method: 'get' | 'post' | 'patch',
    path: string,
    cookie: string | null = platformCookie,
  ) => {
    const req = http()
      [method](path)
      .set('Origin', process.env.APP_URL ?? ORIGIN);
    return cookie ? req.set('Cookie', cookie) : req;
  };
  const verifiedUser = (overrides: Partial<User> = {}) =>
    createUser(ds(), { emailVerifiedAt: new Date(), ...overrides });
  const newCommunity = (adminEmail: string, overrides: object = {}) => ({
    name: 'Robotik Topluluğu',
    slug: 'robotik',
    shortDescription: 'Yarışma takımları ve lehim atölyeleri.',
    city: 'Balıkesir',
    category: 'teknoloji',
    adminEmail,
    ...overrides,
  });
  async function list(query: object = {}) {
    const response = await send('get', BASE).query(query).expect(200);
    return response.body as PlatformCommunityListResponse;
  }
  const names = async (query: object = {}) =>
    (await list(query)).items.map((item) => item.name);
  /** Başarısız bir istek geride topluluk, üyelik ya da izin bırakmamalı. */
  async function expectNothingCreated() {
    expect(await ds().getRepository(Community).count()).toBe(0);
    expect(await ds().getRepository(Membership).count()).toBe(0);
    expect(await ds().getRepository(AdminPermission).count()).toBe(0);
  }

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  beforeEach(async () => {
    await truncateAllTables(ds());
    platformAdmin = await verifiedUser({ isPlatformAdmin: true });
    platformCookie = await sessionCookie(testApp.app, platformAdmin);
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  describe('yetki (plan 12.2 #11)', () => {
    const endpoints = [
      ['get', BASE],
      ['get', `${BASE}/${randomUUID()}`],
      ['post', BASE],
      ['patch', `${BASE}/${randomUUID()}`],
    ] as const;

    it.each(endpoints)('%s %s oturumsuz 401', async (method, path) => {
      const response = await send(method, path, null).expect(401);
      expect(response.body).toMatchObject({ code: 'UNAUTHENTICATED' });
    });

    it.each(endpoints)(
      '%s %s topluluk yöneticisine de 403',
      async (method, path) => {
        const user = await verifiedUser();
        const community = await createCommunity(ds());
        await createAdmin(ds(), community.id, user.id);

        const cookie = await sessionCookie(testApp.app, user);
        const response = await send(method, path, cookie).expect(403);
        expect(response.body).toMatchObject({ code: 'FORBIDDEN' });
      },
    );

    it('topluluk yöneticisi kendi topluluğunu bu yolla değiştiremez', async () => {
      const user = await verifiedUser();
      const community = await createCommunity(ds());
      await createAdmin(ds(), community.id, user.id);

      await send(
        'patch',
        `${BASE}/${community.id}`,
        await sessionCookie(testApp.app, user),
      )
        .send({ name: 'Ele Geçirildi' })
        .expect(403);
      const after = await ds()
        .getRepository(Community)
        .findOneByOrFail({ id: community.id });
      expect(after.name).toBe(community.name);
    });
  });

  describe('POST /platform/communities', () => {
    it('topluluğu ve bütün izinlere sahip ilk yöneticisini birlikte oluşturur', async () => {
      const admin = await verifiedUser({ fullName: 'Elif Kaya' });

      const response = await send('post', BASE)
        .send(newCommunity(admin.email, { brandColor: 'lilac' }))
        .expect(201);

      const body = response.body as PlatformCommunityResponse;
      expect(body).toEqual({
        id: expect.any(String) as string,
        name: 'Robotik Topluluğu',
        slug: 'robotik',
        shortDescription: 'Yarışma takımları ve lehim atölyeleri.',
        city: 'Balıkesir',
        category: 'teknoloji',
        isActive: true,
        admins: [
          { userId: admin.id, fullName: 'Elif Kaya', permissions: ALL_GRANTS },
        ],
      });

      const memberships = await ds().getRepository(Membership).find();
      expect(memberships).toHaveLength(1);
      expect(memberships[0]).toMatchObject({
        communityId: body.id,
        userId: admin.id,
        status: MembershipStatus.Approved,
        role: MembershipRole.Admin,
        decidedById: platformAdmin.id,
        decidedAt: expect.any(Date) as Date,
      });
      const permissions = await ds().getRepository(AdminPermission).find();
      expect(permissions.map((row) => row.permission).sort()).toEqual(
        [...ALL_COMMUNITY_PERMISSIONS].sort(),
      );
      expect(permissions.every((row) => row.grantedById === null)).toBe(true);
      expect(await ds().getRepository(Notification).find()).toMatchObject([
        {
          userId: admin.id,
          communityId: body.id,
          type: NotificationType.AdminPermissionsChanged,
        },
      ]);
    });

    it('açılan topluluk hemen keşifte görünür ve ilk yönetici panelini kullanır', async () => {
      const admin = await verifiedUser();
      await send('post', BASE).send(newCommunity(admin.email)).expect(201);

      const found = await http()
        .get('/api/v1/communities')
        .query({ q: 'ROBOTİK' })
        .expect(200);
      expect(found.body).toMatchObject({
        items: [{ slug: 'robotik', memberCount: 1 }],
      });
      const cookie = await sessionCookie(testApp.app, admin);
      await send('get', '/api/v1/manage/robotik/overview', cookie).expect(200);
      await send('patch', '/api/v1/manage/robotik/community', cookie)
        .send({ joinCondition: 'Açık başvuru' })
        .expect(200);
    });

    it('platform yöneticisi açtığı topluluğun paneline giremez (plan 3.1)', async () => {
      const admin = await verifiedUser();
      await send('post', BASE).send(newCommunity(admin.email)).expect(201);

      await send('get', '/api/v1/manage/robotik/overview').expect(404);
    });

    it('seçilmeyen rengi listeden atar, yazılmayan tanıtımı kısa tanıtımla başlatır', async () => {
      const admin = await verifiedUser();
      await send('post', BASE).send(newCommunity(admin.email)).expect(201);

      const community = await ds()
        .getRepository(Community)
        .findOneByOrFail({ slug: 'robotik' });
      expect(BRAND_COLORS).toContain(community.brandColor);
      expect(community.description).toBe(
        'Yarışma takımları ve lehim atölyeleri.',
      );
      expect(community.applicationQuestions).toEqual([]);
    });

    it('gönderilen uzun tanıtımı satırlarıyla saklar', async () => {
      const admin = await verifiedUser();
      const description = 'Birinci paragraf.\n\nİkinci paragraf.';
      await send('post', BASE)
        .send(newCommunity(admin.email, { description }))
        .expect(201);

      const community = await ds()
        .getRepository(Community)
        .findOneByOrFail({ slug: 'robotik' });
      expect(community.description).toBe(description);
    });

    it('yöneticinin e-postasında boşluk ve büyük harf fark etmez', async () => {
      const admin = await verifiedUser({ email: 'elif@example.com' });
      const response = await send('post', BASE)
        .send(newCommunity('  Elif@Example.com '))
        .expect(201);
      expect(
        (response.body as PlatformCommunityResponse).admins[0].userId,
      ).toBe(admin.id);
    });

    it('kayıtlı olmayan ya da silinmiş hesapta USER_NOT_FOUND; topluluk oluşmaz', async () => {
      const deleted = await verifiedUser({ deletedAt: new Date() });
      for (const email of ['yok@example.com', deleted.email]) {
        const response = await send('post', BASE)
          .send(newCommunity(email))
          .expect(404);
        expect(response.body).toMatchObject({ code: 'USER_NOT_FOUND' });
      }
      await expectNothingCreated();
    });

    it('adresi doğrulanmamış hesap yönetici yapılmaz; topluluk oluşmaz', async () => {
      const unverified = await createUser(ds());
      const response = await send('post', BASE)
        .send(newCommunity(unverified.email))
        .expect(403);
      expect(response.body).toMatchObject({ code: 'EMAIL_NOT_VERIFIED' });
      await expectNothingCreated();
    });

    it('adres kullanılıyorsa (pasif toplulukta bile) COMMUNITY_SLUG_TAKEN; üyelik de oluşmaz', async () => {
      await createCommunity(ds(), { slug: 'robotik', isActive: false });
      const admin = await verifiedUser();

      const response = await send('post', BASE)
        .send(newCommunity(admin.email))
        .expect(409);
      expect(response.body).toMatchObject({ code: 'COMMUNITY_SLUG_TAKEN' });
      expect(await ds().getRepository(Community).count()).toBe(1);
      expect(await ds().getRepository(Membership).count()).toBe(0);
    });

    it('aynı adresle aynı anda gelen iki istekten yalnızca biri topluluk açar', async () => {
      const admin = await verifiedUser();
      const responses = await Promise.all([
        send('post', BASE).send(newCommunity(admin.email)),
        send('post', BASE).send(newCommunity(admin.email)),
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([
        201, 409,
      ]);
      expect(await ds().getRepository(Community).count()).toBe(1);
      expect(await ds().getRepository(Membership).count()).toBe(1);
    });

    it.each([
      ['name', { name: '   ' }],
      ['name', { name: 'a'.repeat(121) }],
      ['name', { name: 'Robotik\u0000' }],
      ['slug', { slug: 'Robotik' }],
      ['slug', { slug: 'doğa' }],
      ['slug', { slug: '-robotik' }],
      ['slug', { slug: 'robotik--kulup' }],
      ['slug', { slug: 'a'.repeat(81) }],
      ['shortDescription', { shortDescription: '' }],
      ['shortDescription', { shortDescription: 'a'.repeat(161) }],
      ['description', { description: 'a'.repeat(3001) }],
      ['city', { city: 'Atlantis' }],
      ['city', { city: undefined }],
      ['category', { category: 'Teknoloji' }],
      ['brandColor', { brandColor: '#ff0000' }],
      ['adminEmail', { adminEmail: 'eposta-degil' }],
      // Sözleşmede olmayan alan kabul edilmez.
      ['isActive', { isActive: false }],
      ['adminUserId', { adminUserId: randomUUID() }],
    ])('geçersiz %s 400 döner: %j', async (field, override) => {
      const admin = await verifiedUser();
      const response = await send('post', BASE)
        .send(newCommunity(admin.email, override))
        .expect(400);
      const body = response.body as {
        code: string;
        details: { field: string }[];
      };
      expect(body.code).toBe('VALIDATION_ERROR');
      expect(body.details.map((detail) => detail.field)).toContain(field);
      await expectNothingCreated();
    });
  });

  describe('GET /platform/communities', () => {
    it('pasifler dahil hepsini Türkçe alfabeye göre, yöneticileriyle döner', async () => {
      const robotik = await createCommunity(ds(), {
        name: 'Robotik',
        slug: 'robotik',
      });
      await createCommunity(ds(), { name: 'Şiir', isActive: false });
      await createCommunity(ds(), { name: 'Çevre' });
      await createCommunity(ds(), { name: 'Sinema' });
      const zeynep = await verifiedUser({ fullName: 'Zeynep' });
      const cagri = await verifiedUser({ fullName: 'Çağrı' });
      await createAdmin(ds(), robotik.id, zeynep.id);
      await createAdmin(ds(), robotik.id, cagri.id);
      // Üye, bekleyen ve ayrılan kişi yönetici listesinde yer almaz.
      for (const status of [
        MembershipStatus.Approved,
        MembershipStatus.Pending,
        MembershipStatus.Left,
      ]) {
        const user = await verifiedUser();
        await createMembership(ds(), robotik.id, user.id, { status });
      }

      const { items, meta } = await list();

      expect(items.map((item) => item.name)).toEqual([
        'Çevre',
        'Robotik',
        'Sinema',
        'Şiir',
      ]);
      expect(items[1]).toEqual({
        id: robotik.id,
        name: 'Robotik',
        slug: 'robotik',
        shortDescription: robotik.shortDescription,
        city: robotik.city,
        category: robotik.category,
        isActive: true,
        admins: [
          { userId: cagri.id, fullName: 'Çağrı', permissions: ALL_GRANTS },
          { userId: zeynep.id, fullName: 'Zeynep', permissions: ALL_GRANTS },
        ],
      });
      expect(meta).toEqual({
        page: 1,
        limit: 20,
        total: 4,
        statusCounts: { active: 3, passive: 1 },
      });
    });

    it('topluluk yoksa boş liste ve sıfır sayılar döner', async () => {
      expect(await list()).toEqual({
        items: [],
        meta: {
          page: 1,
          limit: 20,
          total: 0,
          statusCounts: { active: 0, passive: 0 },
        },
      });
    });

    it('aktiflik süzgeci listeyi daraltır, sekme sayılarını değiştirmez', async () => {
      await createCommunity(ds(), { name: 'Aktif Bir' });
      await createCommunity(ds(), { name: 'Aktif İki' });
      await createCommunity(ds(), { name: 'Pasif', isActive: false });
      const statusCounts = { active: 2, passive: 1 };

      expect(await names({ isActive: 'false' })).toEqual(['Pasif']);
      expect((await list({ isActive: 'false' })).meta).toMatchObject({
        total: 1,
        statusCounts,
      });
      expect(await names({ isActive: 'true' })).toEqual([
        'Aktif Bir',
        'Aktif İki',
      ]);
      expect((await list({ isActive: 'true' })).meta).toMatchObject({
        total: 2,
        statusCounts,
      });
      expect(await names({ isActive: '' })).toHaveLength(3);
    });

    it('ada ve adrese göre arar; sayılar aramaya uyar', async () => {
      await createCommunity(ds(), { name: 'Işık Topluluğu', slug: 'fotograf' });
      await createCommunity(ds(), { name: 'Satranç', slug: 'satranc' });

      expect(await names({ q: 'ISIK' })).toEqual(['Işık Topluluğu']);
      expect(await names({ q: 'fotograf' })).toEqual(['Işık Topluluğu']);
      expect((await list({ q: 'satranç' })).meta).toMatchObject({
        total: 1,
        statusCounts: { active: 1, passive: 0 },
      });
      // `%` joker değil, aranan bir karakterdir.
      expect(await names({ q: '%' })).toEqual([]);
    });

    it('sayfalar', async () => {
      for (const name of ['A', 'B', 'C']) await createCommunity(ds(), { name });

      const second = await list({ page: 2, limit: 2 });
      expect(second.items.map((item) => item.name)).toEqual(['C']);
      expect(second.meta).toMatchObject({ page: 2, limit: 2, total: 3 });
    });

    it.each([{ isActive: 'evet' }, { q: 'a'.repeat(101) }, { limit: 51 }])(
      'geçersiz sorgu 400 döner: %j',
      async (query) => {
        await send('get', BASE).query(query).expect(400);
      },
    );
  });

  describe('GET /platform/communities/:id', () => {
    it('pasif topluluğu da yöneticileriyle döner', async () => {
      const community = await createCommunity(ds(), { isActive: false });
      const admin = await verifiedUser();
      await createAdmin(ds(), community.id, admin.id);

      const response = await send('get', `${BASE}/${community.id}`).expect(200);
      expect(response.body).toMatchObject({
        id: community.id,
        isActive: false,
        admins: [{ userId: admin.id, fullName: admin.fullName }],
      });
    });

    it.each([randomUUID(), 'kimlik-degil', '%00'])(
      'olmayan ya da biçimsiz kimlik 404: %s',
      async (id) => {
        await send('get', `${BASE}/${id}`).expect(404);
        await send('patch', `${BASE}/${id}`).send({ name: 'X' }).expect(404);
      },
    );
  });

  describe('PATCH /platform/communities/:id', () => {
    const patch = (id: string, body: object) =>
      send('patch', `${BASE}/${id}`).send(body);

    it('adı değiştirir; topluluk yeni adıyla bulunur, eskisiyle bulunmaz', async () => {
      const admin = await verifiedUser();
      await send('post', BASE).send(newCommunity(admin.email)).expect(201);
      const [{ id }] = (await list()).items;

      const response = await patch(id, { name: '  Yapay Zekâ  ' }).expect(200);

      expect(response.body).toMatchObject({
        id,
        name: 'Yapay Zekâ',
        slug: 'robotik',
        isActive: true,
        admins: [{ userId: admin.id, fullName: admin.fullName }],
      });
      const search = async (q: string) =>
        (
          (await http().get('/api/v1/communities').query({ q }).expect(200))
            .body as { items: unknown[] }
        ).items.length;
      expect(await search('yapay zeka')).toBe(1);
      expect(await search('robotik')).toBe(0);
    });

    it('adresi değiştirir; sayfa ve panel yeni adreste açılır, eskisi 404 olur', async () => {
      const community = await createCommunity(ds(), { slug: 'eski-adres' });
      const admin = await verifiedUser();
      await createAdmin(ds(), community.id, admin.id);
      const cookie = await sessionCookie(testApp.app, admin);

      await patch(community.id, { slug: 'yeni-adres' }).expect(200);

      await http().get('/api/v1/communities/yeni-adres').expect(200);
      await http().get('/api/v1/communities/eski-adres').expect(404);
      await send('get', '/api/v1/manage/yeni-adres/overview', cookie).expect(
        200,
      );
      await send('get', '/api/v1/manage/eski-adres/overview', cookie).expect(
        404,
      );
    });

    it('pasif yapılan topluluk sitede görünmez, paneli çalışır; yeniden aktif yapılabilir', async () => {
      const community = await createCommunity(ds(), { slug: 'cevre' });
      const admin = await verifiedUser();
      await createAdmin(ds(), community.id, admin.id);
      const cookie = await sessionCookie(testApp.app, admin);

      await patch(community.id, { isActive: false }).expect(200);
      await http().get('/api/v1/communities/cevre').expect(404);
      await send('get', '/api/v1/manage/cevre/overview', cookie).expect(200);

      await patch(community.id, { isActive: true }).expect(200);
      await http().get('/api/v1/communities/cevre').expect(200);
    });

    it('başka topluluğun adresi 409 döner, hiçbir alan değişmez', async () => {
      await createCommunity(ds(), { slug: 'dolu' });
      const community = await createCommunity(ds(), { name: 'Satranç' });

      const response = await patch(community.id, {
        name: 'Yeni Ad',
        slug: 'dolu',
      }).expect(409);

      expect(response.body).toMatchObject({ code: 'COMMUNITY_SLUG_TAKEN' });
      const after = await ds()
        .getRepository(Community)
        .findOneByOrFail({ id: community.id });
      expect(after).toMatchObject({ name: 'Satranç', slug: community.slug });
    });

    it('kendi adresini yeniden göndermek ya da boş gövde sorun çıkarmaz', async () => {
      const community = await createCommunity(ds());
      await patch(community.id, { slug: community.slug }).expect(200);
      const response = await patch(community.id, {}).expect(200);
      expect(response.body).toMatchObject({
        name: community.name,
        slug: community.slug,
        isActive: true,
      });
    });

    it('aynı anda yöneticinin yaptığı değişiklik arama metninde kaybolmaz', async () => {
      const community = await createCommunity(ds(), {
        slug: 'yaris',
        name: 'Eski Ad',
        city: 'Balıkesir',
      });
      const admin = await verifiedUser();
      await createAdmin(ds(), community.id, admin.id);
      const cookie = await sessionCookie(testApp.app, admin);

      const [byPlatform, byAdmin] = await Promise.all([
        patch(community.id, { name: 'Yelken' }),
        send('patch', '/api/v1/manage/yaris/community', cookie).send({
          city: 'İzmir',
        }),
      ]);
      expect([byPlatform.status, byAdmin.status]).toEqual([200, 200]);

      const after = await ds()
        .getRepository(Community)
        .findOneByOrFail({ id: community.id });
      expect(after).toMatchObject({
        name: 'Yelken',
        city: 'İzmir',
        searchText: 'yelken izmir teknoloji',
      });
    });

    it.each([
      ['name', { name: null }],
      ['name', { name: '' }],
      ['slug', { slug: null }],
      ['slug', { slug: 'Büyük Harf' }],
      ['isActive', { isActive: null }],
      ['isActive', { isActive: 'false' }],
      // Sayfanın içeriği topluluğun yöneticisinindir.
      ['shortDescription', { shortDescription: 'Yeni' }],
      ['city', { city: 'İzmir' }],
    ])('geçersiz %s 400 döner: %j', async (field, body) => {
      const community = await createCommunity(ds());
      const response = await patch(community.id, body).expect(400);
      expect(
        (response.body as { details: { field: string }[] }).details.map(
          (detail) => detail.field,
        ),
      ).toContain(field);
    });
  });
});
