import request from 'supertest';
import { truncateAllTables } from './utils/database.js';
import { createAppWithEnv } from './utils/rate-limit-app.js';
import type { TestApp } from './utils/test-app.js';

/**
 * Canlıdaki durum: frontend API'ye Next.js sunucusu üzerinden gelir; backend bütün istekleri
 * o sunucunun IP'sinden görür. TRUST_PROXY=1 ile kullanıcının IP'si X-Forwarded-For'dan okunur.
 */
describe('İstek sınırı: güvenilen sunucu arkasında (TRUST_PROXY=1)', () => {
  let testApp: TestApp;
  const login = (ip: string) =>
    request(testApp.app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email: 'hedef@example.com', password: 'yanlis-sifre' });

  beforeEach(async () => {
    testApp = await createAppWithEnv({
      RATE_LIMIT_LOGIN: '3',
      TRUST_PROXY: '1',
    });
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
