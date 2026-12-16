import request from 'supertest';
import { PasswordService } from '../src/modules/auth/password.service.js';
import { sessionCookie } from './utils/auth.js';
import { truncateAllTables } from './utils/database.js';
import { createUser } from './utils/factories.js';
import { createAppWithEnv } from './utils/rate-limit-app.js';
import type { TestApp } from './utils/test-app.js';

// Gerçek değerler dakikada 10, 5, 300, 120, 3000'dir (plan 7.2.3); testte küçük tutulur.
const LIMITS = {
  RATE_LIMIT_LOGIN: '3',
  RATE_LIMIT_REGISTER: '2',
  RATE_LIMIT_FORGOT_PASSWORD: '2',
  RATE_LIMIT_RESET_PASSWORD: '3',
  RATE_LIMIT_RESEND_VERIFICATION: '2',
  RATE_LIMIT_AUTH_IP: '8',
  RATE_LIMIT_USER: '4',
  RATE_LIMIT_IP: '6',
  TRUST_PROXY: '',
};

const TOO_MANY = {
  statusCode: 429,
  code: 'TOO_MANY_REQUESTS',
  message: 'Çok fazla istek gönderdin. Biraz sonra tekrar dene.',
};

describe('İstek sınırı', () => {
  let testApp: TestApp;
  const http = () => request(testApp.app.getHttpServer());
  const login = (email: string) =>
    http().post('/api/v1/auth/login').send({ email, password: 'yanlis-sifre' });
  const register = (email: string) =>
    http()
      .post('/api/v1/auth/register')
      .send({ email, password: 'guclu-bir-sifre', fullName: 'Test Kişi' });

  // Her test yeni bir uygulamayla, yani sıfırlanmış sayaçlarla başlar.
  beforeEach(async () => {
    testApp = await createAppWithEnv(LIMITS);
    await truncateAllTables(testApp.dataSource);
  });

  afterEach(async () => {
    await testApp.app.close();
  });

  describe('giriş: IP + e-posta', () => {
    it('aynı e-postayla sınır aşılınca 429 döner; başka e-posta engellenmez', async () => {
      for (let i = 0; i < 3; i++) {
        await login('hedef@example.com').expect(401);
      }

      const blocked = await login('hedef@example.com').expect(429);
      expect(blocked.body).toEqual(TOO_MANY);
      expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);

      // Aynı ağdaki başka biri (aynı IP, farklı e-posta) giriş deneyebilir.
      await login('baskasi@example.com').expect(401);
    });

    it('e-postanın büyük/küçük harfle ya da boşlukla yazılması sınırı atlatmaz', async () => {
      await login('hedef@example.com').expect(401);
      await login('HEDEF@example.com').expect(401);
      await login('  Hedef@Example.com ').expect(401);

      await login('hedef@EXAMPLE.com').expect(429);
    });

    it('sınır aşıldıktan sonra doğru şifre de kabul edilmez', async () => {
      await register('gercek@example.com').expect(201);
      for (let i = 0; i < 3; i++) {
        await login('gercek@example.com').expect(401);
      }

      await http()
        .post('/api/v1/auth/login')
        .send({ email: 'gercek@example.com', password: 'guclu-bir-sifre' })
        .expect(429);
    });
  });

  describe('kayıt: IP + e-posta', () => {
    it('aynı e-postayla sınır aşılınca 429 döner', async () => {
      await register('ayni@example.com').expect(201);
      await register('ayni@example.com').expect(409);

      const blocked = await register('ayni@example.com').expect(429);
      expect(blocked.body).toEqual(TOO_MANY);
    });
  });

  describe('şifremi unuttum: IP + e-posta', () => {
    const forgot = (email: string) =>
      http().post('/api/v1/auth/forgot-password').send({ email });

    it('aynı adres için sınır aşılınca 429 döner; başka adres engellenmez', async () => {
      await forgot('hedef@example.com').expect(204);
      await forgot('hedef@example.com').expect(204);

      const blocked = await forgot('HEDEF@example.com').expect(429);
      expect(blocked.body).toEqual(TOO_MANY);

      await forgot('baskasi@example.com').expect(204);
    });

    it('sınır aşılınca kayıtlı adrese de e-posta gitmez', async () => {
      await register('gercek@example.com').expect(201);
      testApp.mail.reset();
      await forgot('gercek@example.com').expect(204);
      await forgot('gercek@example.com').expect(204);

      await forgot('gercek@example.com').expect(429);

      expect(testApp.mail.sentTo('gercek@example.com')).toHaveLength(2);
    });
  });

  describe('şifre sıfırlama: IP', () => {
    it("farklı token'larla da olsa tek IP sınırı aşamaz", async () => {
      const reset = (token: string) =>
        http()
          .post('/api/v1/auth/reset-password')
          .send({ token, password: 'yeni-guclu-sifre' });
      for (let i = 0; i < 3; i++) {
        await reset(`deneme-${i}`).expect(400);
      }

      const blocked = await reset('deneme-son').expect(429);
      expect(blocked.body).toEqual(TOO_MANY);
    });
  });

  describe('doğrulama e-postasını yeniden gönderme: kullanıcı', () => {
    it('kullanıcı başına sayar; başka kullanıcı etkilenmez', async () => {
      const resend = (cookie: string) =>
        http().post('/api/v1/auth/resend-verification').set('Cookie', cookie);
      const first = await createUser(testApp.dataSource);
      const firstCookie = await sessionCookie(testApp.app, first);
      const secondCookie = await sessionCookie(
        testApp.app,
        await createUser(testApp.dataSource),
      );
      await resend(firstCookie).expect(204);
      await resend(firstCookie).expect(204);

      await resend(firstCookie).expect(429);

      expect(testApp.mail.sentTo(first.email)).toHaveLength(2);
      await resend(secondCookie).expect(204);
    });
  });

  describe('şifre değiştirme: kullanıcı', () => {
    it('mevcut şifre deneme yanılmayla bulunamaz; başka kullanıcı etkilenmez', async () => {
      const change = (cookie: string) =>
        http()
          .patch('/api/v1/me/password')
          .set('Cookie', cookie)
          .send({ currentPassword: 'tahmin', newPassword: 'yeni-guclu-sifre' });
      const first = await sessionCookie(
        testApp.app,
        await createUser(testApp.dataSource),
      );
      const second = await sessionCookie(
        testApp.app,
        await createUser(testApp.dataSource),
      );
      for (let i = 0; i < 3; i++) {
        await change(first).expect(400);
      }

      const blocked = await change(first).expect(429);
      expect(blocked.body).toEqual(TOO_MANY);
      await change(second).expect(400);
    });
  });

  describe('giriş ve kayıt uçlarının toplamı: IP', () => {
    it('farklı e-postalarla da olsa tek IP toplam sınırı aşamaz', async () => {
      for (let i = 0; i < 4; i++) {
        await login(`kisi-${i}@example.com`).expect(401);
        await register(`yeni-${i}@example.com`).expect(201);
      }

      await login('dokuzuncu@example.com').expect(429);
      await register('onuncu@example.com').expect(429);
    });

    it('başarılı girişler toplam sayaca yazılmaz; hatalı denemeler yazılır', async () => {
      const passwordHash = await testApp.app
        .get(PasswordService)
        .hash('guclu-bir-sifre');
      // Toplam sınır 8: aynı IP'den 12 kişi doğru şifreyle girer (kampüs Wi-Fi'si).
      for (let i = 0; i < 12; i++) {
        const user = await createUser(testApp.dataSource, { passwordHash });
        await http()
          .post('/api/v1/auth/login')
          .send({ email: user.email, password: 'guclu-bir-sifre' })
          .expect(200);
      }

      for (let i = 0; i < 8; i++) {
        await login(`kisi-${i}@example.com`).expect(401);
      }
      await login('dokuzuncu@example.com').expect(429);
    });

    it('sınır dolunca doğru şifreyle giriş de reddedilir', async () => {
      const passwordHash = await testApp.app
        .get(PasswordService)
        .hash('guclu-bir-sifre');
      const user = await createUser(testApp.dataSource, { passwordHash });
      for (let i = 0; i < 8; i++) {
        await login(`kisi-${i}@example.com`).expect(401);
      }

      await http()
        .post('/api/v1/auth/login')
        .send({ email: user.email, password: 'guclu-bir-sifre' })
        .expect(429);
    });

    it('başarılı kayıtlar her zaman sayılır (tek IP sınırsız hesap açamaz)', async () => {
      for (let i = 0; i < 8; i++) {
        await register(`yeni-${i}@example.com`).expect(201);
      }

      await register('dokuzuncu@example.com').expect(429);
      expect(testApp.mail.sentTo('dokuzuncu@example.com')).toHaveLength(0);
    });

    it('şifremi unuttum istekleri her zaman sayılır (hep 204 döner)', async () => {
      const forgot = (email: string) =>
        http().post('/api/v1/auth/forgot-password').send({ email });
      for (let i = 0; i < 8; i++) {
        await forgot(`adres-${i}@example.com`).expect(204);
      }

      await forgot('dokuzuncu@example.com').expect(429);
    });

    it('doğrulama hatasıyla biten denemeler de sayılır', async () => {
      for (let i = 0; i < 8; i++) {
        await http()
          .post('/api/v1/auth/login')
          .send({ email: `gecersiz-${i}`, password: 'sifre' })
          .expect(400);
      }

      await login('dokuzuncu@example.com').expect(429);
    });

    it('doğrulama e-postasını yeniden gönderme istekleri her zaman sayılır (çok hesapla e-posta yağdırılamaz)', async () => {
      const resend = (cookie: string) =>
        http().post('/api/v1/auth/resend-verification').set('Cookie', cookie);
      // Kullanıcı başına sınır 2; 4 hesap × 2 istek toplam sınırı (8) doldurur.
      for (let i = 0; i < 4; i++) {
        const cookie = await sessionCookie(
          testApp.app,
          await createUser(testApp.dataSource),
        );
        for (let j = 0; j < 2; j++) {
          await resend(cookie).expect(204);
        }
      }

      const fifth = await createUser(testApp.dataSource);
      await resend(await sessionCookie(testApp.app, fifth)).expect(429);
      expect(testApp.mail.sentTo(fifth.email)).toHaveLength(0);
    });

    it('başarılı şifre değiştirme toplam sayaca yazılmaz', async () => {
      const passwordHash = await testApp.app
        .get(PasswordService)
        .hash('guclu-bir-sifre');
      // 10 başarılı istek; toplam sınır 8.
      for (let i = 0; i < 10; i++) {
        const user = await createUser(testApp.dataSource, { passwordHash });
        await http()
          .patch('/api/v1/me/password')
          .set('Cookie', await sessionCookie(testApp.app, user))
          .send({
            currentPassword: 'guclu-bir-sifre',
            newPassword: 'yeni-guclu-sifre',
          })
          .expect(204);
      }

      await login('kisi@example.com').expect(401);
    });

    it('aynı anda gönderilen hatalı denemeler sınırı aşamaz', async () => {
      const responses = await Promise.all(
        Array.from({ length: 12 }, (_, i) => login(`kisi-${i}@example.com`)),
      );

      const statuses = responses.map((response) => response.status);
      expect(statuses.filter((status) => status === 401)).toHaveLength(8);
      expect(statuses.filter((status) => status === 429)).toHaveLength(4);
    });

    it('bu uçlardaki istekler genel sınırdan düşmez', async () => {
      for (let i = 0; i < 8; i++) {
        await login(`kisi-${i}@example.com`).expect(401);
      }

      // Genel IP sınırı 6; yukarıdaki 8 istek ona sayılmadı.
      await http().get('/api/v1/health').expect(200);
    });
  });

  describe('diğer uçlar', () => {
    it('oturum yoksa IP başına sayar', async () => {
      for (let i = 0; i < 6; i++) {
        await http().get('/api/v1/health').expect(200);
      }

      const blocked = await http().get('/api/v1/health').expect(429);
      expect(blocked.body).toEqual(TOO_MANY);
    });

    it("oturum varsa kullanıcı başına sayar; aynı IP'deki başka kullanıcı etkilenmez", async () => {
      const first = await sessionCookie(
        testApp.app,
        await createUser(testApp.dataSource),
      );
      const second = await sessionCookie(
        testApp.app,
        await createUser(testApp.dataSource),
      );
      for (let i = 0; i < 4; i++) {
        await http().get('/api/v1/auth/me').set('Cookie', first).expect(200);
      }

      await http().get('/api/v1/auth/me').set('Cookie', first).expect(429);
      await http().get('/api/v1/auth/me').set('Cookie', second).expect(200);
    });

    it('geçersiz cookie kullanıcı sayacı açmaz; IP sınırına sayılır', async () => {
      for (let i = 0; i < 6; i++) {
        await http()
          .get('/api/v1/health')
          .set('Cookie', `toplulukca_session=uydurma-${i}`)
          .expect(200);
      }

      await http()
        .get('/api/v1/health')
        .set('Cookie', 'toplulukca_session=uydurma-son')
        .expect(429);
    });
  });

  describe('X-Forwarded-For, güvenilen sunucu yokken', () => {
    it("elle yazılmış başlık yok sayılır; sayaç bağlantının gerçek IP'sine göre tutulur", async () => {
      for (let i = 0; i < 3; i++) {
        await login('hedef@example.com')
          .set('X-Forwarded-For', `203.0.113.${i}`)
          .expect(401);
      }

      await login('hedef@example.com')
        .set('X-Forwarded-For', '203.0.113.99')
        .expect(429);
    });
  });
});
