import { jest } from '@jest/globals';
import request from 'supertest';
import type { CommunityListResponse } from '../src/modules/communities/dto/community-responses.dto.js';
import type { Community } from '../src/modules/communities/entities/community.entity.js';
import { MembershipStatus } from '../src/modules/memberships/entities/membership.entity.js';
import { sessionCookie } from './utils/auth.js';
import { truncateAllTables } from './utils/database.js';
import {
  createAdmin,
  createCommunity,
  createMembership,
  createUser,
} from './utils/factories.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

const NO_COUNTS = {
  teknoloji: 0,
  'sanat-kultur': 0,
  'spor-doga': 0,
  'sosyal-sorumluluk': 0,
  kariyer: 0,
  denizcilik: 0,
};

describe('GET /communities (keşif)', () => {
  let testApp: TestApp;
  const ds = () => testApp.dataSource;

  const get = (query: object = {}, cookie?: string) => {
    const req = request(testApp.app.getHttpServer())
      .get('/api/v1/communities')
      .query(query);
    return cookie ? req.set('Cookie', cookie) : req;
  };
  async function list(query: object = {}, cookie?: string) {
    const response = await get(query, cookie).expect(200);
    return response.body as CommunityListResponse;
  }
  const names = async (query: object = {}) =>
    (await list(query)).items.map((item) => item.name);

  async function addMembers(
    community: Community,
    count: number,
    status = MembershipStatus.Approved,
  ) {
    for (let i = 0; i < count; i++) {
      const user = await createUser(ds());
      await createMembership(ds(), community.id, user.id, { status });
    }
  }

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  beforeEach(async () => {
    await truncateAllTables(ds());
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  it('ziyaretçiye yalnızca aktif toplulukları, sözleşmedeki alanlarla döner', async () => {
    const community = await createCommunity(ds(), {
      name: 'Kordon Doğa Yürüyüşleri',
      shortDescription: 'Hafta sonu yürüyüşleri.',
      city: 'İzmir',
      category: 'spor-doga',
      brandColor: 'mint',
    });
    await addMembers(community, 2);
    await addMembers(community, 1, MembershipStatus.Pending);
    await addMembers(community, 1, MembershipStatus.Rejected);
    await addMembers(community, 1, MembershipStatus.Left);
    await createCommunity(ds(), { isActive: false });

    expect(await list()).toEqual({
      items: [
        {
          slug: community.slug,
          name: 'Kordon Doğa Yürüyüşleri',
          shortDescription: 'Hafta sonu yürüyüşleri.',
          city: 'İzmir',
          category: 'spor-doga',
          brandColor: 'mint',
          memberCount: 2,
          viewer: null,
        },
      ],
      meta: {
        page: 1,
        limit: 20,
        total: 1,
        categoryCounts: { ...NO_COUNTS, 'spor-doga': 1 },
      },
    });
  });

  it('topluluk yoksa boş liste ve sıfır sayılar döner', async () => {
    expect(await list()).toEqual({
      items: [],
      meta: { page: 1, limit: 20, total: 0, categoryCounts: NO_COUNTS },
    });
  });

  it('en kalabalık önce gelir; eşitlikte Türkçe alfabe sırası', async () => {
    await createCommunity(ds(), { name: 'Zeytin' });
    await createCommunity(ds(), { name: 'Şiir' });
    await createCommunity(ds(), { name: 'Sinema' });
    await createCommunity(ds(), { name: 'Çınar' });
    await createCommunity(ds(), { name: 'Dans' });
    await addMembers(await createCommunity(ds(), { name: 'Satranç' }), 2);
    await addMembers(await createCommunity(ds(), { name: 'Tiyatro' }), 3);

    expect(await names()).toEqual([
      'Tiyatro',
      'Satranç',
      'Çınar',
      'Dans',
      'Sinema',
      'Şiir',
      'Zeytin',
    ]);
  });

  describe('arama', () => {
    it('büyük/küçük harf ve Türkçe karakter fark etmez (plan 12.2 #30)', async () => {
      await createCommunity(ds(), { name: 'Gül', city: 'Isparta' });
      await createCommunity(ds(), { name: 'Boğaz', city: 'İstanbul' });
      await createCommunity(ds(), { name: 'Çiçek', city: 'Van' });

      for (const q of ['ISPARTA', 'ısparta', 'isparta', '  Isparta ']) {
        expect(await names({ q })).toEqual(['Gül']);
      }
      for (const q of ['İstanbul', 'ISTANBUL', 'istanbul']) {
        expect(await names({ q })).toEqual(['Boğaz']);
      }
      for (const q of ['Çiçek', 'cicek', 'ÇİÇEK', 'içe']) {
        expect(await names({ q })).toEqual(['Çiçek']);
      }
    });

    it('kategorinin görünen adında da arar', async () => {
      await createCommunity(ds(), { name: 'Yelken', category: 'denizcilik' });
      await createCommunity(ds(), { name: 'Koro', category: 'sanat-kultur' });

      expect(await names({ q: 'sanat ve kültür' })).toEqual(['Koro']);
    });

    it('% _ ve \\ düz karakter olarak aranır', async () => {
      await createCommunity(ds(), { name: '%100 Gönüllü' });
      await createCommunity(ds(), { name: 'kod_atölyesi' });
      await createCommunity(ds(), { name: 'Ters\\Bölü' });
      await createCommunity(ds(), { name: 'Sade' });

      expect(await names({ q: '%' })).toEqual(['%100 Gönüllü']);
      expect(await names({ q: '_' })).toEqual(['kod_atölyesi']);
      expect(await names({ q: '\\' })).toEqual(['Ters\\Bölü']);
    });

    it('SQL parçası metin olarak aranır', async () => {
      await createCommunity(ds());

      expect(await names({ q: "' OR 1=1 --" })).toEqual([]);
    });
  });

  it('şehir ve kategori süzgeçleri aramayla birlikte çalışır', async () => {
    await createCommunity(ds(), { name: 'Kod A', city: 'İzmir' });
    await createCommunity(ds(), { name: 'Kod B', city: 'Van' });
    await createCommunity(ds(), {
      name: 'Kod C',
      city: 'İzmir',
      category: 'kariyer',
    });
    await createCommunity(ds(), { name: 'Başka', city: 'İzmir' });

    expect(await names({ city: 'İzmir' })).toEqual(['Başka', 'Kod A', 'Kod C']);
    expect(await names({ category: 'kariyer' })).toEqual(['Kod C']);
    expect(
      await names({ q: 'kod', city: 'İzmir', category: 'teknoloji' }),
    ).toEqual(['Kod A']);
  });

  it('kategori sayıları arama ve şehre uyar, seçili kategoriye uymaz; pasifleri saymaz', async () => {
    await createCommunity(ds(), { name: 'Kod A', city: 'İzmir' });
    await createCommunity(ds(), { name: 'Kod B', city: 'İzmir' });
    await createCommunity(ds(), {
      name: 'Kod C',
      city: 'İzmir',
      category: 'kariyer',
    });
    await createCommunity(ds(), { name: 'Kod D', city: 'Van' });
    await createCommunity(ds(), { name: 'Koro', city: 'İzmir' });
    await createCommunity(ds(), {
      name: 'Kod Pasif',
      city: 'İzmir',
      isActive: false,
    });

    const { items, meta } = await list({
      q: 'kod',
      city: 'İzmir',
      category: 'kariyer',
    });

    expect(items.map((item) => item.name)).toEqual(['Kod C']);
    expect(meta).toMatchObject({
      total: 1,
      categoryCounts: { ...NO_COUNTS, teknoloji: 2, kariyer: 1 },
    });
    // Seçilen kategoride sonuç yoksa toplam 0, diğer kategorilerin sayısı yine görünür.
    const empty = await list({ q: 'kod', category: 'denizcilik' });
    expect(empty.items).toEqual([]);
    expect(empty.meta).toMatchObject({
      total: 0,
      categoryCounts: { ...NO_COUNTS, teknoloji: 3, kariyer: 1 },
    });
  });

  it('sayfalar birbirini tekrar etmez ve hiçbir topluluğu atlamaz', async () => {
    for (let i = 0; i < 5; i++) {
      await createCommunity(ds(), { name: 'Aynı Ad' });
    }

    const slugs: string[] = [];
    for (const [page, size] of [
      [1, 2],
      [2, 2],
      [3, 1],
      [4, 0],
    ]) {
      const { items, meta } = await list({ page, limit: 2 });
      expect(items).toHaveLength(size);
      expect(meta).toMatchObject({ page, limit: 2, total: 5 });
      slugs.push(...items.map((item) => item.slug));
    }

    expect(new Set(slugs).size).toBe(5);
  });

  it('oturum varsa viewer yalnızca kendi durumunu taşır', async () => {
    const user = await createUser(ds());
    const cookie = await sessionCookie(testApp.app, user);
    const other = await createUser(ds());
    const expected: Record<string, string> = {};
    for (const status of ['PENDING', 'APPROVED', 'REJECTED', 'LEFT', null]) {
      const community = await createCommunity(ds());
      if (status) {
        await createMembership(ds(), community.id, user.id, {
          status: status as MembershipStatus,
        });
      }
      await createMembership(ds(), community.id, other.id);
      expected[community.slug] =
        status === null || status === 'LEFT' ? 'NONE' : status;
    }

    const { items } = await list({}, cookie);

    expect(
      Object.fromEntries(items.map((item) => [item.slug, item.viewer])),
    ).toEqual(
      Object.fromEntries(
        Object.entries(expected).map(([slug, membershipStatus]) => [
          slug,
          {
            membershipStatus,
            role: membershipStatus === 'APPROVED' ? 'MEMBER' : null,
          },
        ]),
      ),
    );
  });

  it('viewer.role yöneticiyi sıradan üyeden ayırır', async () => {
    const user = await createUser(ds());
    const managed = await createCommunity(ds());
    await createAdmin(ds(), managed.id, user.id);
    const joined = await createCommunity(ds());
    await createMembership(ds(), joined.id, user.id);

    const { items } = await list({}, await sessionCookie(testApp.app, user));

    expect(
      Object.fromEntries(items.map((item) => [item.slug, item.viewer])),
    ).toEqual({
      [managed.slug]: { membershipStatus: 'APPROVED', role: 'ADMIN' },
      [joined.slug]: { membershipStatus: 'APPROVED', role: 'MEMBER' },
    });
  });

  it('sorgu sayısı listedeki topluluk sayısına bağlı değildir (plan 14.3)', async () => {
    const user = await createUser(ds());
    const cookie = await sessionCookie(testApp.app, user);
    const countQueries = async () => {
      const spy = jest.spyOn(ds().driver, 'createQueryRunner');
      await list({}, cookie);
      const count = spy.mock.calls.length;
      spy.mockRestore();
      return count;
    };
    await createCommunity(ds());
    const withOne = await countQueries();
    for (let i = 0; i < 9; i++) await createCommunity(ds());

    expect(withOne).toBeGreaterThan(0);
    expect(await countQueries()).toBe(withOne);
  });

  it('boş süzgeçler yok sayılır', async () => {
    await createCommunity(ds(), { name: 'Tek' });

    expect(await names({ q: '  ', city: '', category: '' })).toEqual(['Tek']);
  });

  it('geçersiz sorgu 400 döner', async () => {
    for (const [query, field] of [
      ['city=Atlantis', 'city'],
      ['city=izmir', 'city'],
      ['category=Teknoloji', 'category'],
      ['q=a&q=b', 'q'],
      ['q=a%00b', 'q'],
      [`q=${'a'.repeat(101)}`, 'q'],
      ['limit=51', 'limit'],
      ['page=0', 'page'],
      ['page=99999999999999999999', 'page'],
      ['sehir=Van', 'sehir'],
    ]) {
      const response = await request(testApp.app.getHttpServer()).get(
        `/api/v1/communities?${query}`,
      );
      expect({ query, status: response.status }).toEqual({
        query,
        status: 400,
      });
      expect(response.body).toMatchObject({
        code: 'VALIDATION_ERROR',
        details: [{ field }],
      });
    }
  });
});
