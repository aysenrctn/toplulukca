import request from 'supertest';
import { createTestApp, type TestApp } from './utils/test-app.js';

describe('GET /api/v1/meta', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  it('giriş yapmadan şehir, kategori ve renk listelerini döner', async () => {
    const response = await request(testApp.app.getHttpServer())
      .get('/api/v1/meta')
      .expect(200);

    const body = response.body as {
      cities: string[];
      categories: { key: string; label: string }[];
      brandColors: string[];
    };
    expect(Object.keys(body).sort()).toEqual([
      'brandColors',
      'categories',
      'cities',
    ]);
    expect(body.cities).toHaveLength(81);
    expect(body.cities[0]).toBe('Adana');
    expect(body.cities).toContain('İstanbul');
    expect(body.categories).toContainEqual({
      key: 'denizcilik',
      label: 'Denizcilik',
    });
    expect(body.categories).toHaveLength(6);
    expect(body.brandColors).toEqual([
      'pink',
      'peach',
      'sage',
      'butter',
      'lilac',
      'coral',
      'mint',
      'sand',
    ]);
    expect(response.headers['cache-control']).toBe('public, max-age=3600');
  });
});
