import request from 'supertest';
import { createTestApp, type TestApp } from './utils/test-app.js';

describe('API dokümanı (/api/docs)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp({ swagger: true });
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  it('arayüz sayfası açılır', async () => {
    const response = await request(testApp.app.getHttpServer())
      .get('/api/docs')
      .redirects(1)
      .expect(200);

    expect(response.headers['content-type']).toContain('text/html');
  });

  it('OpenAPI JSON uygulamanın uçlarını /api/v1 ön ekiyle listeler', async () => {
    const response = await request(testApp.app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);

    const document = response.body as {
      openapi: string;
      info: { title: string };
      paths: Record<string, unknown>;
    };
    expect(document.info.title).toBe('Toplulukça API');
    expect(Object.keys(document.paths)).toEqual(
      expect.arrayContaining([
        '/api/v1/health',
        '/api/v1/meta',
        '/api/v1/auth/login',
      ]),
    );
  });
});
