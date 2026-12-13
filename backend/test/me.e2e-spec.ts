import request from 'supertest';
import { CommunityPermission } from '../src/modules/memberships/community-permission.js';
import { AdminPermission } from '../src/modules/memberships/entities/admin-permission.entity.js';
import {
  MembershipRole,
  MembershipStatus,
} from '../src/modules/memberships/entities/membership.entity.js';
import { User } from '../src/modules/users/entities/user.entity.js';
import { sessionCookie } from './utils/auth.js';
import { truncateAllTables } from './utils/database.js';
import {
  createAdmin,
  createCommunity,
  createMembership,
  createUser,
} from './utils/factories.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

const OLD_PASSWORD = 'eski-guclu-sifre';
const NEW_PASSWORD = 'yeni-guclu-sifre';

describe('/me', () => {
  let testApp: TestApp;
  let counter = 0;
  const http = () => request(testApp.app.getHttpServer());
  const users = () => testApp.dataSource.getRepository(User);

  /** Veritabanında kullanıcı açar ve oturum cookie'sini döner. */
  async function signedIn(overrides: Partial<User> = {}) {
    const user = await createUser(testApp.dataSource, overrides);
    return { user, cookie: await sessionCookie(testApp.app, user) };
  }

  /** Gerçek şifresi olan hesap açar (şifre testleri için). */
  async function registered() {
    const email = `profil-${++counter}@example.com`;
    const response = await http()
      .post('/api/v1/auth/register')
      .send({ email, password: OLD_PASSWORD, fullName: 'Test Kişi' })
      .expect(201);
    const setCookie = response.headers['set-cookie'] as unknown as string[];
    return { email, cookie: setCookie[0].split(';')[0] };
  }

  const login = (email: string, password: string) =>
    http().post('/api/v1/auth/login').send({ email, password });

  beforeAll(async () => {
    testApp = await createTestApp();
    await truncateAllTables(testApp.dataSource);
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  describe('oturum şartı', () => {
    it.each([
      ['get', '/api/v1/me'],
      ['patch', '/api/v1/me'],
      ['patch', '/api/v1/me/password'],
      ['get', '/api/v1/me/managed-communities'],
    ] as const)('%s %s giriş yapmadan 401 döner', async (method, path) => {
      const response = await http()[method](path).expect(401);

      expect(response.body).toMatchObject({ code: 'UNAUTHENTICATED' });
    });
  });

  describe('GET /me', () => {
    it('kendi profilini döner; şifre ve oturum bilgisi yanıtta yoktur', async () => {
      const { user, cookie } = await signedIn({
        phone: '0555 000 00 00',
        city: 'Balıkesir',
      });

      const response = await http()
        .get('/api/v1/me')
        .set('Cookie', cookie)
        .expect(200);

      expect(response.body).toEqual({
        id: user.id,
        email: user.email,
        emailVerified: false,
        fullName: user.fullName,
        phone: '0555 000 00 00',
        city: 'Balıkesir',
        isPlatformAdmin: false,
        emailNotificationsEnabled: true,
        createdAt: user.createdAt.toISOString(),
      });
    });
  });

  describe('PATCH /me', () => {
    const patch = (cookie: string, body: Record<string, unknown>) =>
      http().patch('/api/v1/me').set('Cookie', cookie).send(body);

    it('ad, telefon, şehir ve bildirim tercihini değiştirir', async () => {
      const { user, cookie } = await signedIn();

      const response = await patch(cookie, {
        fullName: '  Yeni Ad Soyad ',
        phone: ' 0555 111 22 33 ',
        city: ' İzmir ',
        emailNotificationsEnabled: false,
      }).expect(200);

      expect(response.body).toMatchObject({
        id: user.id,
        fullName: 'Yeni Ad Soyad',
        phone: '0555 111 22 33',
        city: 'İzmir',
        emailNotificationsEnabled: false,
      });
      expect(await users().findOneByOrFail({ id: user.id })).toMatchObject({
        fullName: 'Yeni Ad Soyad',
        phone: '0555 111 22 33',
        city: 'İzmir',
        emailNotificationsEnabled: false,
      });
    });

    it('yalnızca gönderilen alan değişir', async () => {
      const { user, cookie } = await signedIn({
        phone: '0555 000 00 00',
        city: 'Balıkesir',
      });

      const response = await patch(cookie, { city: 'Bursa' }).expect(200);

      expect(response.body).toMatchObject({
        fullName: user.fullName,
        phone: '0555 000 00 00',
        city: 'Bursa',
        emailNotificationsEnabled: true,
      });
    });

    it('telefon ve şehir null ya da boş metinle silinir', async () => {
      const { cookie } = await signedIn({
        phone: '0555 000 00 00',
        city: 'Balıkesir',
      });

      const response = await patch(cookie, { phone: null, city: '  ' }).expect(
        200,
      );

      expect(response.body).toMatchObject({ phone: null, city: null });
    });

    it('boş gövde hiçbir şeyi değiştirmez', async () => {
      const { user, cookie } = await signedIn({ city: 'Balıkesir' });

      const response = await patch(cookie, {}).expect(200);

      expect(response.body).toMatchObject({
        fullName: user.fullName,
        city: 'Balıkesir',
      });
    });

    it.each([
      ['email', { email: 'baska@example.com' }],
      ['isPlatformAdmin', { isPlatformAdmin: true }],
      ['emailVerified', { emailVerified: true }],
      ['passwordHash', { passwordHash: 'x' }],
      ['tokenVersion', { tokenVersion: 0 }],
      ['deletedAt', { deletedAt: null }],
    ])('%s alanı bu uçtan değiştirilemez', async (field, body) => {
      const { user, cookie } = await signedIn();

      const response = await patch(cookie, {
        ...body,
        fullName: 'Değişmemeli',
      }).expect(400);

      expect(response.body).toMatchObject({
        code: 'VALIDATION_ERROR',
        details: [{ field }],
      });
      const after = await users().findOneByOrFail({ id: user.id });
      expect(after).toMatchObject({
        email: user.email,
        fullName: user.fullName,
        isPlatformAdmin: false,
        emailVerifiedAt: null,
      });
    });

    it.each([
      ['ad null', { fullName: null }, 'fullName'],
      ['ad çok kısa', { fullName: ' a ' }, 'fullName'],
      ['ad çok uzun', { fullName: 'a'.repeat(101) }, 'fullName'],
      ['adda kontrol karakteri', { fullName: 'Ali\u0000Veli' }, 'fullName'],
      ['telefon çok uzun', { phone: '5'.repeat(21) }, 'phone'],
      ['telefon sayı', { phone: 5551112233 }, 'phone'],
      ['şehir çok uzun', { city: 'a'.repeat(51) }, 'city'],
      [
        'bildirim tercihi metin',
        { emailNotificationsEnabled: 'evet' },
        'emailNotificationsEnabled',
      ],
      [
        'bildirim tercihi null',
        { emailNotificationsEnabled: null },
        'emailNotificationsEnabled',
      ],
    ])('geçersiz değer reddedilir: %s', async (_name, body, field) => {
      const { user, cookie } = await signedIn();

      const response = await patch(cookie, body).expect(400);

      expect(response.body).toMatchObject({
        code: 'VALIDATION_ERROR',
        details: [{ field }],
      });
      const after = await users().findOneByOrFail({ id: user.id });
      expect(after.fullName).toBe(user.fullName);
    });

    it('yalnızca oturumdaki kullanıcıyı değiştirir', async () => {
      const { cookie } = await signedIn();
      const other = await createUser(testApp.dataSource, { city: 'Ankara' });

      await patch(cookie, { fullName: 'Yeni Ad', city: 'İzmir' }).expect(200);

      expect(await users().findOneByOrFail({ id: other.id })).toMatchObject({
        fullName: other.fullName,
        city: 'Ankara',
      });
    });
  });

  describe('PATCH /me/password', () => {
    const change = (
      cookie: string,
      currentPassword: string,
      newPassword = NEW_PASSWORD,
    ) =>
      http()
        .patch('/api/v1/me/password')
        .set('Cookie', cookie)
        .send({ currentPassword, newPassword });

    it('şifreyi değiştirir: yeni şifreyle girilir, eskisiyle girilemez', async () => {
      const { email, cookie } = await registered();

      const response = await change(cookie, OLD_PASSWORD).expect(204);

      expect(response.body).toEqual({});
      await login(email, NEW_PASSWORD).expect(200);
      await login(email, OLD_PASSWORD).expect(401);
    });

    it('isteği yapan cihaz yeni cookie alır; eski cookie (diğer cihazlar) düşer', async () => {
      const { cookie } = await registered();

      const response = await change(cookie, OLD_PASSWORD).expect(204);

      const setCookie = response.headers['set-cookie'] as unknown as string[];
      const newCookie = setCookie[0].split(';')[0];
      expect(newCookie).not.toBe(cookie);
      expect(setCookie[0]).toContain('HttpOnly');
      await http().get('/api/v1/me').set('Cookie', newCookie).expect(200);
      await http().get('/api/v1/me').set('Cookie', cookie).expect(401);
    });

    it('mevcut şifre yanlışsa 400 WRONG_CURRENT_PASSWORD döner ve hiçbir şey değişmez', async () => {
      const { email, cookie } = await registered();

      const response = await change(cookie, 'yanlis-sifre').expect(400);

      expect(response.body).toEqual({
        statusCode: 400,
        code: 'WRONG_CURRENT_PASSWORD',
        message: 'Mevcut şifreniz hatalı.',
      });
      expect(response.headers['set-cookie']).toBeUndefined();
      await http().get('/api/v1/me').set('Cookie', cookie).expect(200);
      await login(email, OLD_PASSWORD).expect(200);
      await login(email, NEW_PASSWORD).expect(401);
    });

    it('yeni şifre kısaysa 400 döner ve şifre değişmez', async () => {
      const { email, cookie } = await registered();

      const response = await change(cookie, OLD_PASSWORD, 'kisa').expect(400);

      expect(response.body).toMatchObject({
        code: 'VALIDATION_ERROR',
        details: [{ field: 'newPassword' }],
      });
      await login(email, OLD_PASSWORD).expect(200);
    });

    it('başkasının şifresini bilmek kendi oturumunda işe yaramaz', async () => {
      const first = await registered();
      const second = await signedIn();

      // second'ın kendi şifresi OLD_PASSWORD değil; first'ün şifresiyle denenir.
      await change(second.cookie, OLD_PASSWORD).expect(400);

      await login(first.email, OLD_PASSWORD).expect(200);
    });

    it('şifre değişince daha önce istenmiş sıfırlama bağlantısı kullanılamaz', async () => {
      const { email, cookie } = await registered();
      await http()
        .post('/api/v1/auth/forgot-password')
        .send({ email })
        .expect(204);
      const token = testApp.mail.lastTokenFor(email, 'password-reset');

      await change(cookie, OLD_PASSWORD).expect(204);

      const response = await http()
        .post('/api/v1/auth/reset-password')
        .send({ token, password: 'ucuncu-bir-sifre' })
        .expect(400);
      expect(response.body).toMatchObject({ code: 'RESET_TOKEN_INVALID' });
      await login(email, NEW_PASSWORD).expect(200);
    });
  });

  describe('GET /me/managed-communities', () => {
    const managed = (cookie: string) =>
      http().get('/api/v1/me/managed-communities').set('Cookie', cookie);

    it('yalnızca yöneticisi olduğu toplulukları, ada göre sıralı döner', async () => {
      const { user, cookie } = await signedIn();
      const ds = testApp.dataSource;
      const zeytin = await createCommunity(ds, {
        name: 'Zeytin Kulübü',
        brandColor: 'sage',
      });
      const ata = await createCommunity(ds, { name: 'Ata Kulübü' });
      const memberOnly = await createCommunity(ds, { name: 'Üye Olduğum' });
      const pending = await createCommunity(ds, { name: 'Başvurduğum' });
      const left = await createCommunity(ds, { name: 'Ayrıldığım' });
      const someoneElses = await createCommunity(ds, { name: 'Başkasının' });
      const admin = { role: MembershipRole.Admin };
      await createAdmin(ds, zeytin.id, user.id, [
        CommunityPermission.Events,
        CommunityPermission.Members,
      ]);
      await createAdmin(ds, ata.id, user.id);
      await createMembership(ds, memberOnly.id, user.id);
      await createMembership(ds, pending.id, user.id, {
        status: MembershipStatus.Pending,
      });
      await createMembership(ds, left.id, user.id, {
        status: MembershipStatus.Left,
      });
      const other = await createUser(ds);
      await createMembership(ds, someoneElses.id, other.id, admin);
      // Aynı toplulukta başka bir yönetici olması listeyi çoğaltmaz, izinleri de karışmaz.
      await createAdmin(ds, zeytin.id, other.id, [CommunityPermission.Admins]);

      const response = await managed(cookie).expect(200);

      expect(response.body).toEqual({
        items: [
          {
            id: ata.id,
            slug: ata.slug,
            name: 'Ata Kulübü',
            brandColor: ata.brandColor,
            permissions: [
              'MEMBERS',
              'EVENTS',
              'ANNOUNCEMENTS',
              'COMMUNITY',
              'ADMINS',
            ],
            isActive: true,
          },
          {
            id: zeytin.id,
            slug: zeytin.slug,
            name: 'Zeytin Kulübü',
            brandColor: 'sage',
            permissions: ['MEMBERS', 'EVENTS'],
            isActive: true,
          },
        ],
      });
    });

    it('adları Türkçe alfabeye göre sıralar', async () => {
      const { user, cookie } = await signedIn();
      for (const name of [
        'Zanaat',
        'Şiir',
        'Satranç',
        'İzcilik',
        'Ilgaz',
        'Çevre',
        'Cam',
      ]) {
        const community = await createCommunity(testApp.dataSource, { name });
        await createAdmin(testApp.dataSource, community.id, user.id);
      }

      const response = await managed(cookie).expect(200);

      const names = (response.body as { items: { name: string }[] }).items.map(
        (item) => item.name,
      );
      expect(names).toEqual([
        'Cam',
        'Çevre',
        'Ilgaz',
        'İzcilik',
        'Satranç',
        'Şiir',
        'Zanaat',
      ]);
    });

    it('hiçbir topluluğu yönetmeyen kullanıcıya boş liste döner', async () => {
      const { cookie } = await signedIn();

      const response = await managed(cookie).expect(200);

      expect(response.body).toEqual({ items: [] });
    });

    it('yöneticiliği alınan kullanıcının listesinden topluluk hemen düşer', async () => {
      const { user, cookie } = await signedIn();
      const community = await createCommunity(testApp.dataSource);
      const membership = await createMembership(
        testApp.dataSource,
        community.id,
        user.id,
        { role: MembershipRole.Admin },
      );
      expect(
        (await managed(cookie).expect(200)).body as { items: unknown[] },
      ).toMatchObject({ items: [{ id: community.id }] });

      await testApp.dataSource
        .getRepository('memberships')
        .update({ id: membership.id }, { role: MembershipRole.Member });

      expect((await managed(cookie).expect(200)).body).toEqual({ items: [] });
    });

    it('izni geri alınınca liste bir sonraki istekte güncel izinleri döner', async () => {
      const { user, cookie } = await signedIn();
      const community = await createCommunity(testApp.dataSource);
      const membership = await createAdmin(
        testApp.dataSource,
        community.id,
        user.id,
        [CommunityPermission.Events, CommunityPermission.Announcements],
      );

      await testApp.dataSource.getRepository(AdminPermission).delete({
        membershipId: membership.id,
        permission: CommunityPermission.Events,
      });

      const response = await managed(cookie).expect(200);
      expect(response.body).toMatchObject({
        items: [{ id: community.id, permissions: ['ANNOUNCEMENTS'] }],
      });
    });

    it('izni kalmamış yönetici listede boş izin listesiyle görünür', async () => {
      const { user, cookie } = await signedIn();
      const community = await createCommunity(testApp.dataSource);
      await createAdmin(testApp.dataSource, community.id, user.id, []);

      const response = await managed(cookie).expect(200);

      expect(response.body).toMatchObject({
        items: [{ id: community.id, permissions: [] }],
      });
    });

    it('pasif topluluk da listede yer alır; isActive ile ayırt edilir', async () => {
      const { user, cookie } = await signedIn();
      const community = await createCommunity(testApp.dataSource, {
        isActive: false,
      });
      await createMembership(testApp.dataSource, community.id, user.id, {
        role: MembershipRole.Admin,
      });

      const response = await managed(cookie).expect(200);

      expect(response.body).toMatchObject({
        items: [{ id: community.id, isActive: false }],
      });
    });
  });
});
