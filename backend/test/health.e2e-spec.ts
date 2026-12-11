import request from 'supertest';
import { createTestApp, type TestApp } from './utils/test-app.js';

describe('GET /api/v1/health', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  it('uygulama ve veritabanı ayaktaysa 200 döner', async () => {
    const response = await request(testApp.app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(response.body).toEqual({ status: 'ok', database: 'up' });
  });

  it('/api/v1 ön eki olmadan çağrılınca 404 döner', async () => {
    await request(testApp.app.getHttpServer()).get('/health').expect(404);
  });
});
