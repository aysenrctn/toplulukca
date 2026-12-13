import request from 'supertest';
import { truncateAllTables } from './utils/database.js';
import { createAppWithEnv } from './utils/rate-limit-app.js';
import type { TestApp } from './utils/test-app.js';

/**
 * Canlıdaki durum: frontend API'ye Next.js sunucusu üzerinden gelir; backend bütün istekleri
 * o sunucunun IP'sinden görür. TRUST_PROXY=1 ile kullanıcının IP'si X-Forwarded-For'dan okunur.
 */
// Ayarlar uygulama modülü ilk yüklenirken okunur; bu dosyadaki bütün testler aynı ayarları kullanır.
const ENV = {
  TRUST_PROXY: '1',
  RATE_LIMIT_LOGIN: '3',
  RATE_LIMIT_FORGOT_PASSWORD_PER_EMAIL_HOURLY: '3',
};

describe('İstek sınırı: güvenilen sunucu arkasında (TRUST_PROXY=1)', () => {
  let testApp: TestApp;
  const login = (ip: string) =>
    request(testApp.app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email: 'hedef@example.com', password: 'yanlis-sifre' });

  beforeEach(async () => {
    testApp = await createAppWithEnv(ENV);
    await truncateAllTables(testApp.dataSource);
  });

  afterEach(async () => {
    await testApp.app.close();
  });

  it("sayaçlar başlıktaki IP'ye göre ayrı tutulur", async () => {
    for (let i = 0; i < 3; i++) {
      await login('203.0.113.7').expect(401);
    }
    await login('203.0.113.7').expect(429);

    // Aynı hesaba başka bir IP'den gelen deneme ayrı sayılır.
    await login('198.51.100.20').expect(401);
  });

  it('kullanıcının başa eklediği sahte adres değil, güvenilen sunucunun yazdığı son adres okunur', async () => {
    // Saldırgan her istekte başlığın başına farklı bir adres yazar; aradaki sunucu
    // gerçek adresi sona ekler. Güvenilen sunucu sayısı 1 olduğu için sondaki okunur.
    for (let i = 0; i < 3; i++) {
      await login(`10.9.9.${i}, 203.0.113.7`).expect(401);
    }

    await login('10.9.9.99, 203.0.113.7').expect(429);
  });
});

describe('Şifremi unuttum: adres başına saatlik sınır (TRUST_PROXY=1)', () => {
  let testApp: TestApp;
  const forgot = (ip: string, email: string) =>
    request(testApp.app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .set('X-Forwarded-For', ip)
      .send({ email });

  beforeEach(async () => {
    testApp = await createAppWithEnv(ENV);
    await truncateAllTables(testApp.dataSource);
  });

  afterEach(async () => {
    await testApp.app.close();
  });

  it("farklı IP'lerden de olsa tek adrese sınırdan fazla istek atılamaz", async () => {
    for (let i = 0; i < 3; i++) {
      await forgot(`198.51.100.${i}`, 'hedef@example.com').expect(204);
    }

    const blocked = await forgot('203.0.113.9', 'HEDEF@example.com').expect(
      429,
    );
    expect(blocked.body).toMatchObject({ code: 'TOO_MANY_REQUESTS' });
    // Sınır bir saatlik: bekleme süresi bir dakikadan uzun.
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(60);

    // Başka bir adres etkilenmez.
    await forgot('203.0.113.9', 'baskasi@example.com').expect(204);
  });

  it('sınır aşılınca kayıtlı adrese de e-posta gitmez', async () => {
    await request(testApp.app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'gercek@example.com',
        password: 'guclu-bir-sifre',
        fullName: 'Test Kişi',
      })
      .expect(201);
    testApp.mail.reset();
    for (let i = 0; i < 3; i++) {
      await forgot(`198.51.100.${i}`, 'gercek@example.com').expect(204);
    }

    await forgot('203.0.113.9', 'gercek@example.com').expect(429);

    expect(
      testApp.mail.sentTo('gercek@example.com', 'password-reset'),
    ).toHaveLength(3);
  });
});
