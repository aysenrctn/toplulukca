import request from 'supertest';
import { SESSION_COOKIE } from '../src/common/session/session.constants.js';
import { User } from '../src/modules/users/entities/user.entity.js';
import { truncateAllTables } from './utils/database.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

const INVALID_CREDENTIALS = {
  statusCode: 401,
  code: 'INVALID_CREDENTIALS',
  message: 'E-posta ya da şifre hatalı.',
};

/** Yanıttaki Set-Cookie başlıklarından oturum cookie'sini bulur. */
function sessionSetCookie(response: request.Response): string | undefined {
  const header = response.headers['set-cookie'] as
    string[] | string | undefined;
  const list = Array.isArray(header) ? header : header ? [header] : [];
  return list.find((value) => value.startsWith(`${SESSION_COOKIE}=`));
}

/** "ad=değer; Path=/; ..." başlığından isteğe konacak "ad=değer" kısmını alır. */
const cookiePair = (setCookie: string): string => setCookie.split(';')[0];

describe('auth', () => {
  let testApp: TestApp;
  let counter = 0;
  const http = () => request(testApp.app.getHttpServer());
  const users = () => testApp.dataSource.getRepository(User);
  const newAccount = (overrides: Record<string, unknown> = {}) => ({
    email: `kisi-${++counter}@example.com`,
    password: 'guclu-bir-sifre',
    fullName: 'Test Kişi',
    ...overrides,
  });

  async function registerAndGetCookie(account = newAccount()) {
    const response = await http()
      .post('/api/v1/auth/register')
      .send(account)
      .expect(201);
    return {
      account,
      cookie: cookiePair(sessionSetCookie(response) as string),
    };
  }

  beforeAll(async () => {
    testApp = await createTestApp();
    await truncateAllTables(testApp.dataSource);
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  describe('POST /auth/register', () => {
    it('hesap açar, kullanıcıyı döner ve oturum başlatır', async () => {
      const account = newAccount({
        phone: '0555 000 00 00',
        city: 'Balıkesir',
      });

      const response = await http()
        .post('/api/v1/auth/register')
        .send(account)
        .expect(201);

      expect(response.body).toEqual({
        id: expect.any(String) as string,
        email: account.email,
        emailVerified: false,
        fullName: 'Test Kişi',
        phone: '0555 000 00 00',
        city: 'Balıkesir',
        isPlatformAdmin: false,
        emailNotificationsEnabled: true,
        createdAt: expect.any(String) as string,
      });
      expect(sessionSetCookie(response)).toBeDefined();
    });

    it("oturum cookie'si HttpOnly, SameSite=Lax, 7 günlük ve kök yolda", async () => {
      const response = await http()
        .post('/api/v1/auth/register')
        .send(newAccount())
        .expect(201);

      const cookie = sessionSetCookie(response) as string;
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Lax');
      expect(cookie).toContain('Path=/');
      expect(cookie).toContain('Max-Age=604800');
    });

    it('şifreyi düz hâliyle saklamaz ve yanıtta hiçbir biçimde dönmez', async () => {
      const account = newAccount({ password: 'duz-sifre-gorunmemeli' });

      const response = await http()
        .post('/api/v1/auth/register')
        .send(account)
        .expect(201);

      const stored = await users()
        .createQueryBuilder('user')
        .addSelect('user.passwordHash')
        .where('user.email = :email', { email: account.email })
        .getOneOrFail();
      expect(stored.passwordHash?.startsWith('$argon2id$')).toBe(true);
      expect(stored.passwordHash).not.toContain('duz-sifre-gorunmemeli');
      expect(response.text).not.toContain('duz-sifre-gorunmemeli');
      expect(response.text).not.toContain('argon2');
      expect(response.body).not.toHaveProperty('passwordHash');
      expect(response.body).not.toHaveProperty('tokenVersion');
    });

    it('e-postayı küçük harfe çevirip boşlukları atarak saklar', async () => {
      const response = await http()
        .post('/api/v1/auth/register')
        .send(newAccount({ email: '  Buyuk.Harf@Example.COM ' }))
        .expect(201);

      expect(response.body).toMatchObject({ email: 'buyuk.harf@example.com' });
    });

    it('aynı e-postayla (harf büyüklüğü farklı olsa da) ikinci hesabı reddeder', async () => {
      const account = newAccount({ email: 'tekrar@example.com' });
      await http().post('/api/v1/auth/register').send(account).expect(201);

      const response = await http()
        .post('/api/v1/auth/register')
        .send({ ...account, email: 'TEKRAR@example.com' })
        .expect(409);

      expect(response.body).toEqual({
        statusCode: 409,
        code: 'EMAIL_ALREADY_REGISTERED',
        message: 'Bu e-posta adresiyle bir hesap zaten var.',
      });
      expect(sessionSetCookie(response)).toBeUndefined();
    });

    it('aynı anda gelen iki kayıt isteğinden yalnızca biri başarılı olur', async () => {
      const account = newAccount({ email: 'ayni-anda@example.com' });

      const responses = await Promise.all([
        http().post('/api/v1/auth/register').send(account),
        http().post('/api/v1/auth/register').send(account),
      ]);

      expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
      expect(await users().countBy({ email: 'ayni-anda@example.com' })).toBe(1);
    });

    it.each([
      ['kısa şifre', { password: '1234567' }, 'password'],
      ['geçersiz e-posta', { email: 'e-posta-degil' }, 'email'],
      ['tek harfli ad', { fullName: 'A' }, 'fullName'],
      ['çok uzun şifre', { password: 'x'.repeat(129) }, 'password'],
      ['adda kontrol karakteri', { fullName: 'Test\u0000Kişi' }, 'fullName'],
      ['boş e-posta', { email: '' }, 'email'],
    ])('%s: 400 VALIDATION_ERROR', async (_label, overrides, field) => {
      const response = await http()
        .post('/api/v1/auth/register')
        .send(newAccount(overrides))
        .expect(400);

      expect(response.body).toMatchObject({
        code: 'VALIDATION_ERROR',
        details: [{ field }],
      });
    });

    it('kendini platform yöneticisi yapmaya çalışan isteği reddeder', async () => {
      const account = newAccount({ isPlatformAdmin: true });

      await http().post('/api/v1/auth/register').send(account).expect(400);

      expect(await users().countBy({ email: account.email })).toBe(0);
    });
  });

  describe('POST /auth/login', () => {
    it('doğru bilgilerle oturum başlatır', async () => {
      const { account } = await registerAndGetCookie();

      const response = await http()
        .post('/api/v1/auth/login')
        .send({ email: account.email, password: account.password })
        .expect(200);

      expect(response.body).toMatchObject({ email: account.email });
      expect(sessionSetCookie(response)).toContain('HttpOnly');
    });

    it('e-posta büyük harfle yazılsa da giriş yapılır', async () => {
      const { account } = await registerAndGetCookie();

      await http()
        .post('/api/v1/auth/login')
        .send({
          email: account.email.toUpperCase(),
          password: account.password,
        })
        .expect(200);
    });

    it('yanlış şifre ile kayıtlı olmayan e-posta aynı yanıtı verir', async () => {
      const { account } = await registerAndGetCookie();

      const wrongPassword = await http()
        .post('/api/v1/auth/login')
        .send({ email: account.email, password: 'yanlis-sifre' })
        .expect(401);
      const unknownEmail = await http()
        .post('/api/v1/auth/login')
        .send({ email: 'hic-yok@example.com', password: 'yanlis-sifre' })
        .expect(401);

      expect(wrongPassword.body).toEqual(INVALID_CREDENTIALS);
      expect(unknownEmail.body).toEqual(INVALID_CREDENTIALS);
      expect(sessionSetCookie(wrongPassword)).toBeUndefined();
    });

    it('silinmiş hesapla giriş yapılamaz', async () => {
      const { account } = await registerAndGetCookie();
      await users().update({ email: account.email }, { deletedAt: new Date() });

      const response = await http()
        .post('/api/v1/auth/login')
        .send({ email: account.email, password: account.password })
        .expect(401);

      expect(response.body).toEqual(INVALID_CREDENTIALS);
    });

    it('eksik alanla 400 döner', async () => {
      await http()
        .post('/api/v1/auth/login')
        .send({ email: 'kisi@example.com' })
        .expect(400);
    });
  });

  describe('GET /auth/me', () => {
    it('oturumdaki kullanıcıyı döner', async () => {
      const { account, cookie } = await registerAndGetCookie();

      const response = await http()
        .get('/api/v1/auth/me')
        .set('Cookie', cookie)
        .expect(200);

      expect(response.body).toMatchObject({
        email: account.email,
        fullName: 'Test Kişi',
        emailVerified: false,
      });
      expect(response.body).not.toHaveProperty('passwordHash');
    });

    it('oturum yoksa 401 UNAUTHENTICATED döner', async () => {
      const response = await http().get('/api/v1/auth/me').expect(401);

      expect(response.body).toMatchObject({ code: 'UNAUTHENTICATED' });
    });

    it('giriş yanıtındaki cookie ile de çalışır', async () => {
      const { account } = await registerAndGetCookie();
      const login = await http()
        .post('/api/v1/auth/login')
        .send({ email: account.email, password: account.password })
        .expect(200);

      await http()
        .get('/api/v1/auth/me')
        .set('Cookie', cookiePair(sessionSetCookie(login) as string))
        .expect(200);
    });
  });

  describe('POST /auth/logout', () => {
    it("cookie'yi siler ve eski cookie artık geçmez", async () => {
      const { cookie } = await registerAndGetCookie();

      const response = await http()
        .post('/api/v1/auth/logout')
        .set('Cookie', cookie)
        .expect(204);

      const cleared = sessionSetCookie(response) as string;
      expect(cleared.startsWith(`${SESSION_COOKIE}=;`)).toBe(true);
      expect(cleared).toContain('Expires=Thu, 01 Jan 1970');
      await http().get('/api/v1/auth/me').set('Cookie', cookie).expect(401);
    });

    it('bütün cihazlardaki oturumları düşürür', async () => {
      const { account, cookie: firstDevice } = await registerAndGetCookie();
      const login = await http()
        .post('/api/v1/auth/login')
        .send({ email: account.email, password: account.password })
        .expect(200);
      const secondDevice = cookiePair(sessionSetCookie(login) as string);

      await http()
        .post('/api/v1/auth/logout')
        .set('Cookie', firstDevice)
        .expect(204);

      await http()
        .get('/api/v1/auth/me')
        .set('Cookie', secondDevice)
        .expect(401);
    });

    it('çıkıştan sonra yeniden giriş yapılabilir', async () => {
      const { account, cookie } = await registerAndGetCookie();
      await http()
        .post('/api/v1/auth/logout')
        .set('Cookie', cookie)
        .expect(204);

      const login = await http()
        .post('/api/v1/auth/login')
        .send({ email: account.email, password: account.password })
        .expect(200);

      await http()
        .get('/api/v1/auth/me')
        .set('Cookie', cookiePair(sessionSetCookie(login) as string))
        .expect(200);
    });

    it('oturum yoksa da 204 döner ve cookie silinir', async () => {
      const response = await http().post('/api/v1/auth/logout').expect(204);

      const cleared = sessionSetCookie(response) as string;
      expect(cleared.startsWith(`${SESSION_COOKIE}=;`)).toBe(true);
    });

    it('süresi dolmuş ya da bozuk cookie ile de 204 döner ve cookie silinir', async () => {
      const response = await http()
        .post('/api/v1/auth/logout')
        .set('Cookie', `${SESSION_COOKIE}=bozuk-bir-token`)
        .expect(204);

      const cleared = sessionSetCookie(response) as string;
      expect(cleared.startsWith(`${SESSION_COOKIE}=;`)).toBe(true);
    });

    it('oturumsuz çıkış başka kullanıcının oturumunu etkilemez', async () => {
      const { cookie } = await registerAndGetCookie();

      await http().post('/api/v1/auth/logout').expect(204);

      await http().get('/api/v1/auth/me').set('Cookie', cookie).expect(200);
    });
  });
});
