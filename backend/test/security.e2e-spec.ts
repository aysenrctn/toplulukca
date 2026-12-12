import request from 'supertest';
import { User } from '../src/modules/users/entities/user.entity.js';
import { sessionCookie } from './utils/auth.js';
import { truncateAllTables } from './utils/database.js';
import { createUser } from './utils/factories.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

const APP_ORIGIN = 'http://localhost:3001'; // test ortamındaki APP_URL
const FOREIGN_ORIGIN = 'https://kotu-niyetli.example';

describe('Güvenlik ayarları', () => {
  let testApp: TestApp;
  const http = () => request(testApp.app.getHttpServer());
  const account = (email: string) => ({
    email,
    password: 'guclu-bir-sifre',
    fullName: 'Test Kişi',
  });

  beforeAll(async () => {
    testApp = await createTestApp();
    await truncateAllTables(testApp.dataSource);
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  describe('güvenlik başlıkları (helmet)', () => {
    it('yanıtlara temel güvenlik başlıklarını ekler, sunucu bilgisini gizler', async () => {
      const response = await http().get('/api/v1/health').expect(200);

      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['x-frame-options']).toBeDefined();
      expect(response.headers['x-powered-by']).toBeUndefined();
    });
  });

  describe('CORS', () => {
    it('sitenin adresine cookie ile izin verir', async () => {
      const response = await http()
        .options('/api/v1/auth/login')
        .set('Origin', APP_ORIGIN)
        .set('Access-Control-Request-Method', 'POST')
        .expect(204);

      expect(response.headers['access-control-allow-origin']).toBe(APP_ORIGIN);
      expect(response.headers['access-control-allow-credentials']).toBe('true');
    });

    it('başka bir adresi izinli olarak göstermez', async () => {
      const response = await http()
        .get('/api/v1/health')
        .set('Origin', FOREIGN_ORIGIN);

      expect(response.headers['access-control-allow-origin']).not.toBe(
        FOREIGN_ORIGIN,
      );
      expect(response.headers['access-control-allow-origin']).not.toBe('*');
    });
  });

  describe('CSRF: Origin kontrolü', () => {
    it('başka adresten gelen POST 403 CSRF_ORIGIN_MISMATCH döner ve işlem yapılmaz', async () => {
      const response = await http()
        .post('/api/v1/auth/register')
        .set('Origin', FOREIGN_ORIGIN)
        .send(account('csrf@example.com'))
        .expect(403);

      expect(response.body).toEqual({
        statusCode: 403,
        code: 'CSRF_ORIGIN_MISMATCH',
        message: 'Bu istek izin verilmeyen bir adresten geldi.',
      });
      expect(
        await testApp.dataSource
          .getRepository(User)
          .countBy({ email: 'csrf@example.com' }),
      ).toBe(0);
    });

    it('sitenin kendi adresinden gelen POST geçer', async () => {
      await http()
        .post('/api/v1/auth/register')
        .set('Origin', APP_ORIGIN)
        .send(account('kendi-adres@example.com'))
        .expect(201);
    });

    it('Origin başlığı olmayan POST geçer (tarayıcı dışı istek)', async () => {
      await http()
        .post('/api/v1/auth/register')
        .send(account('basliksiz@example.com'))
        .expect(201);
    });

    it('başka adresten gelen çıkış isteği oturumu düşüremez', async () => {
      const user = await createUser(testApp.dataSource);
      const cookie = await sessionCookie(testApp.app, user);

      await http()
        .post('/api/v1/auth/logout')
        .set('Origin', FOREIGN_ORIGIN)
        .set('Cookie', cookie)
        .expect(403);

      await http().get('/api/v1/auth/me').set('Cookie', cookie).expect(200);
    });

    it('okuma isteklerinde (GET) Origin kontrolü yapılmaz', async () => {
      await http()
        .get('/api/v1/health')
        .set('Origin', FOREIGN_ORIGIN)
        .expect(200);
    });

    it('alan adı benzeyen ama farklı olan adresleri de reddeder', async () => {
      for (const origin of [
        'http://localhost:3002',
        'https://localhost:3001',
        'http://localhost:3001.kotu-niyetli.example',
        'null',
      ]) {
        await http()
          .post('/api/v1/auth/login')
          .set('Origin', origin)
          .send({ email: 'kisi@example.com', password: 'sifre' })
          .expect(403);
      }
    });
  });

  describe('yalnızca JSON gövde', () => {
    const NOT_JSON = {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'İstek gövdesi JSON olmalı (Content-Type: application/json).',
    };

    it('HTML formu biçimindeki (urlencoded) gövdeyi reddeder', async () => {
      const response = await http()
        .post('/api/v1/auth/login')
        .type('form')
        .send({ email: 'kisi@example.com', password: 'guclu-bir-sifre' })
        .expect(400);

      expect(response.body).toEqual(NOT_JSON);
    });

    it('text/plain olarak gönderilen JSON görünümlü gövdeyi reddeder', async () => {
      const response = await http()
        .post('/api/v1/auth/login')
        .set('Content-Type', 'text/plain')
        .send('{"email":"kisi@example.com","password":"guclu-bir-sifre"}')
        .expect(400);

      expect(response.body).toEqual(NOT_JSON);
    });

    it('gövdesiz POST (çıkış) bu kontrolden etkilenmez', async () => {
      const user = await createUser(testApp.dataSource);

      await http()
        .post('/api/v1/auth/logout')
        .set('Cookie', await sessionCookie(testApp.app, user))
        .expect(204);
    });
  });
});
