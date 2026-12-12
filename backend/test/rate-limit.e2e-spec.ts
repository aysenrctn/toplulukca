import request from 'supertest';
import { sessionCookie } from './utils/auth.js';
import { truncateAllTables } from './utils/database.js';
import { createUser } from './utils/factories.js';
import { createAppWithEnv } from './utils/rate-limit-app.js';
import type { TestApp } from './utils/test-app.js';

// Gerçek değerler dakikada 10, 5, 300, 120, 600'dür (plan 7.2.3); testte küçük tutulur.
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
  message: 'Çok fazla istek gönderdiniz. Biraz sonra tekrar deneyin.',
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
