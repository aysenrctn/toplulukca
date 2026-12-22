import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { Paginated } from '../src/common/utils/paginate.js';
import type {
  AnnouncementListResponse,
  ManagedAnnouncementResponse,
} from '../src/modules/announcements/dto/announcement-responses.dto.js';
import {
  Announcement,
  AnnouncementStatus,
  AnnouncementVisibility,
} from '../src/modules/announcements/entities/announcement.entity.js';
import {
  ALL_COMMUNITY_PERMISSIONS,
  CommunityPermission,
} from '../src/modules/memberships/community-permission.js';
import { MembershipStatus } from '../src/modules/memberships/entities/membership.entity.js';
import { Notification } from '../src/modules/notifications/entities/notification.entity.js';
import type { User } from '../src/modules/users/entities/user.entity.js';
import { sessionCookie } from './utils/auth.js';
import { truncateAllTables } from './utils/database.js';
import {
  createAdmin,
  createAnnouncement,
  createCommunity,
  createMembership,
  createUser,
} from './utils/factories.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

const HOUR = 60 * 60 * 1000;
const hoursAgo = (h: number) => new Date(Date.now() - h * HOUR);

describe('Duyurular (US-06)', () => {
  let testApp: TestApp;
  const http = () => request(testApp.app.getHttpServer());
  const ds = () => testApp.dataSource;

  /** Topluluk + yönetici (varsayılan: bütün izinler) + oturum çerezi. */
  async function communityWithAdmin(
    permissions?: readonly CommunityPermission[],
  ) {
    const community = await createCommunity(ds());
    const admin = await createUser(ds());
    await createAdmin(ds(), community.id, admin.id, permissions);
    return {
      community,
      admin,
      cookie: await sessionCookie(testApp.app, admin),
      base: `/api/v1/manage/${community.slug}/announcements`,
    };
  }

  const list = async (slug: string, user: User | null = null, query = '') => {
    const req = http().get(`/api/v1/communities/${slug}/announcements${query}`);
    if (user) req.set('Cookie', await sessionCookie(testApp.app, user));
    return (await req.expect(200)).body as AnnouncementListResponse;
  };
  const titles = (page: AnnouncementListResponse) =>
    page.items.map((item) => item.title);
  const reload = (id: string) =>
    ds().getRepository(Announcement).findOneByOrFail({ id });

  const validBody = () => ({
    title: 'Kulüp odası taşındı',
    content: 'Yeni odamız B-204.\nHafta içi açığız.',
    visibility: AnnouncementVisibility.Public,
  });

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  beforeEach(async () => {
    await truncateAllTables(ds());
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  describe('topluluk sayfası', () => {
    /** Bir herkese açık, bir üyelere özel, ikisinin de yayından kaldırılmış hâli. */
    async function communityWithNews() {
      const { community, admin } = await communityWithAdmin();
      const add = (title: string, overrides: Partial<Announcement>) =>
        createAnnouncement(ds(), community.id, admin.id, {
          title,
          content: `${title} metni`,
          ...overrides,
        });
      await add('Açık', { publishedAt: hoursAgo(2) });
      await add('Özel', {
        visibility: AnnouncementVisibility.MembersOnly,
        publishedAt: hoursAgo(1),
      });
      await add('Kaldırılmış açık', { status: AnnouncementStatus.Unpublished });
      await add('Kaldırılmış özel', {
        visibility: AnnouncementVisibility.MembersOnly,
        status: AnnouncementStatus.Unpublished,
      });
      return { community, admin };
    }

    it('ziyaretçi üyelere özel duyurunun başlığını ve metnini görmez, yalnızca sayısını görür (12.2 #4)', async () => {
      const { community } = await communityWithNews();

      const page = await list(community.slug);

      expect(titles(page)).toEqual(['Açık']);
      expect(page.meta.total).toBe(1);
      expect(page.membersOnlyCount).toBe(1);
      expect(JSON.stringify(page)).not.toMatch(/Özel|özel|Kaldırılmış/);
      // Yazanın kimliği ve adı herkese açık yanıtta yoktur.
      expect(Object.keys(page.items[0]).sort()).toEqual([
        'content',
        'id',
        'publishedAt',
        'title',
        'visibility',
      ]);
    });

    it('onaylı üye ve yönetici hepsini en yeni önce görür; yayından kaldırılan dönmez', async () => {
      const { community, admin } = await communityWithNews();
      const member = await createUser(ds());
      await createMembership(ds(), community.id, member.id);

      for (const user of [member, admin]) {
        const page = await list(community.slug, user);
        expect(titles(page)).toEqual(['Özel', 'Açık']);
        expect(page.meta.total).toBe(2);
        expect(page.membersOnlyCount).toBe(0);
      }
    });

    it.each([
      MembershipStatus.Pending,
      MembershipStatus.Rejected,
      MembershipStatus.Left,
    ])('%s durumundaki kişi üyelere özel duyuruyu görmez', async (status) => {
      const { community } = await communityWithNews();
      const user = await createUser(ds());
      await createMembership(ds(), community.id, user.id, { status });

      const page = await list(community.slug, user);
      expect(titles(page)).toEqual(['Açık']);
      expect(page.membersOnlyCount).toBe(1);
    });

    it("A'nın üyesi ve yöneticisi B'nin üyelere özel duyurusunu görmez", async () => {
      const a = await communityWithAdmin();
      const { community: b } = await communityWithNews();
      const member = await createUser(ds());
      await createMembership(ds(), a.community.id, member.id);

      for (const user of [member, a.admin]) {
        expect(titles(await list(b.slug, user))).toEqual(['Açık']);
      }
      expect(titles(await list(a.community.slug, member))).toEqual([]);
    });

    it('sayfalar', async () => {
      const { community, admin } = await communityWithAdmin();
      for (const h of [3, 2, 1]) {
        await createAnnouncement(ds(), community.id, admin.id, {
          title: `${h} saat önce`,
          publishedAt: hoursAgo(h),
        });
      }

      const page = await list(community.slug, null, '?page=2&limit=2');
      expect(titles(page)).toEqual(['3 saat önce']);
      expect(page.meta).toEqual({ page: 2, limit: 2, total: 3 });
    });

    it('pasif, var olmayan ya da biçimi bozuk topluluk 404', async () => {
      const passive = await createCommunity(ds(), { isActive: false });

      for (const slug of [passive.slug, 'yok-boyle', 'Bozuk%00']) {
        await http()
          .get(`/api/v1/communities/${slug}/announcements`)
          .expect(404);
      }
    });
  });

  describe('yönetim', () => {
    it('yayımlar; yazan oturumdaki yöneticidir, bildirim üretmez', async () => {
      const { community, admin, cookie, base } = await communityWithAdmin();
      await createMembership(ds(), community.id, (await createUser(ds())).id);

      const response = await http()
        .post(base)
        .set('Cookie', cookie)
        .send({ ...validBody(), title: '  Kulüp odası taşındı ' })
        .expect(201);
      const body = response.body as ManagedAnnouncementResponse;

      expect(body).toMatchObject({
        ...validBody(),
        status: AnnouncementStatus.Published,
      });
      expect(Date.now() - new Date(body.publishedAt).getTime()).toBeLessThan(
        60_000,
      );
      expect(await reload(body.id)).toMatchObject({
        communityId: community.id,
        authorId: admin.id,
      });
      expect(titles(await list(community.slug))).toEqual([
        'Kulüp odası taşındı',
      ]);
      expect(await ds().getRepository(Notification).count()).toBe(0);
    });

    it('sınırlar dahil: 160 karakter başlık, 4000 karakter metin', async () => {
      const { cookie, base } = await communityWithAdmin();

      await http()
        .post(base)
        .set('Cookie', cookie)
        .send({
          ...validBody(),
          title: 'a'.repeat(160),
          content: 'a'.repeat(4000),
        })
        .expect(201);
    });

    it.each<[string, object]>([
      ['başlık yok', { title: undefined }],
      ['başlık boş', { title: '  ' }],
      ['başlık 161 karakter', { title: 'a'.repeat(161) }],
      ['başlıkta satır sonu', { title: 'a\nb' }],
      ['metin yok', { content: undefined }],
      ['metin boş', { content: ' \n ' }],
      ['metin 4001 karakter', { content: 'a'.repeat(4001) }],
      ['metinde NUL', { content: 'a\u0000b' }],
      ['görünürlük yok', { visibility: undefined }],
      ['görünürlük geçersiz', { visibility: 'HERKES' }],
      ['yazan gönderilir', { authorId: randomUUID() }],
      ['topluluk gönderilir', { communityId: randomUUID() }],
      ['durum gönderilir', { status: 'UNPUBLISHED' }],
    ])('%s: 400 VALIDATION_ERROR', async (_case, override) => {
      const { cookie, base } = await communityWithAdmin();

      const response = await http()
        .post(base)
        .set('Cookie', cookie)
        .send({ ...validBody(), ...override })
        .expect(400);
      expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' });
      expect(await ds().getRepository(Announcement).count()).toBe(0);
    });

    it('liste yayından kaldırılanları da içerir; tek duyuru döner', async () => {
      const { community, admin, cookie, base } = await communityWithAdmin();
      const old = await createAnnouncement(ds(), community.id, admin.id, {
        status: AnnouncementStatus.Unpublished,
        publishedAt: hoursAgo(5),
      });
      const recent = await createAnnouncement(ds(), community.id, admin.id);

      const page = (await http().get(base).set('Cookie', cookie).expect(200))
        .body as Paginated<ManagedAnnouncementResponse>;
      expect(page.items.map((item) => item.id)).toEqual([recent.id, old.id]);
      expect(page.meta.total).toBe(2);

      const one = await http()
        .get(`${base}/${old.id}`)
        .set('Cookie', cookie)
        .expect(200);
      expect(one.body).toMatchObject({
        id: old.id,
        status: AnnouncementStatus.Unpublished,
      });
    });

    it('PATCH yalnızca gönderilen alanı değiştirir; yazan ve yayın tarihi korunur', async () => {
      const { community, admin, cookie, base } = await communityWithAdmin();
      const author = await createUser(ds());
      const item = await createAnnouncement(ds(), community.id, author.id, {
        title: 'Eski başlık',
        content: 'Eski metin',
        publishedAt: hoursAgo(5),
      });

      await http()
        .patch(`${base}/${item.id}`)
        .set('Cookie', cookie)
        .send({ title: 'Yeni başlık' })
        .expect(200);

      const saved = await reload(item.id);
      expect(saved).toMatchObject({
        title: 'Yeni başlık',
        content: 'Eski metin',
        visibility: AnnouncementVisibility.Public,
        status: AnnouncementStatus.Published,
        authorId: author.id,
        publishedAt: item.publishedAt,
      });
      expect(admin.id).not.toBe(author.id);
    });

    it('üyelere özele çevrilen duyuru ziyaretçiden hemen gizlenir', async () => {
      const { community, admin, cookie, base } = await communityWithAdmin();
      const item = await createAnnouncement(ds(), community.id, admin.id);
      expect((await list(community.slug)).items).toHaveLength(1);

      await http()
        .patch(`${base}/${item.id}`)
        .set('Cookie', cookie)
        .send({ visibility: AnnouncementVisibility.MembersOnly })
        .expect(200);

      const page = await list(community.slug);
      expect(page.items).toEqual([]);
      expect(page.membersOnlyCount).toBe(1);
    });

    it.each<[string, object]>([
      ['title null', { title: null }],
      ['content boş', { content: '' }],
      ['visibility null', { visibility: null }],
      ['status', { status: 'UNPUBLISHED' }],
      ['publishedAt', { publishedAt: new Date().toISOString() }],
    ])('PATCH %s: 400 VALIDATION_ERROR', async (_case, body) => {
      const { community, admin, cookie, base } = await communityWithAdmin();
      const item = await createAnnouncement(ds(), community.id, admin.id);

      const response = await http()
        .patch(`${base}/${item.id}`)
        .set('Cookie', cookie)
        .send(body)
        .expect(400);
      expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' });
    });

    it('yayından kaldırır, düzenler, yeniden yayımlar; ikinci istek zararsızdır, yayın tarihi değişmez', async () => {
      const { community, admin, cookie, base } = await communityWithAdmin();
      const item = await createAnnouncement(ds(), community.id, admin.id, {
        publishedAt: hoursAgo(5),
      });
      const post = async (action: string) =>
        (
          await http()
            .post(`${base}/${item.id}/${action}`)
            .set('Cookie', cookie)
            .expect(200)
        ).body as ManagedAnnouncementResponse;

      for (let i = 0; i < 2; i++) {
        expect((await post('unpublish')).status).toBe(
          AnnouncementStatus.Unpublished,
        );
      }
      const hidden = await list(community.slug, admin);
      expect(hidden.items).toEqual([]);
      expect(hidden.membersOnlyCount).toBe(0);

      await http()
        .patch(`${base}/${item.id}`)
        .set('Cookie', cookie)
        .send({ title: 'Düzeltildi' })
        .expect(200);
      expect((await reload(item.id)).status).toBe(
        AnnouncementStatus.Unpublished,
      );

      for (let i = 0; i < 2; i++) {
        expect(await post('publish')).toMatchObject({
          status: AnnouncementStatus.Published,
          publishedAt: item.publishedAt.toISOString(),
        });
      }
      expect(titles(await list(community.slug))).toEqual(['Düzeltildi']);
    });
  });

  describe('yetki ve topluluk ayrımı', () => {
    type Call = [method: 'get' | 'post' | 'patch', path: string, body?: object];
    const calls = (id: string): Call[] => [
      ['get', ''],
      ['post', '', validBody()],
      ['get', `/${id}`],
      ['patch', `/${id}`, { title: 'Ele geçirildi' }],
      ['post', `/${id}/unpublish`],
      ['post', `/${id}/publish`],
    ];
    const send = (
      base: string,
      [method, path, body]: Call,
      cookie: string | null,
    ) => {
      const req = http()[method](`${base}${path}`);
      if (cookie) req.set('Cookie', cookie);
      return req.send(body);
    };

    it('oturumsuz 401; sıradan üye ve başka topluluğun yöneticisi 404', async () => {
      const { community, admin, base } = await communityWithAdmin();
      const item = await createAnnouncement(ds(), community.id, admin.id);
      const member = await createUser(ds());
      await createMembership(ds(), community.id, member.id);
      const memberCookie = await sessionCookie(testApp.app, member);
      const other = await communityWithAdmin();

      for (const call of calls(item.id)) {
        await send(base, call, null).expect(401);
        await send(base, call, memberCookie).expect(404);
        await send(base, call, other.cookie).expect(404);
      }
      expect(await reload(item.id)).toEqual(item);
      expect(await ds().getRepository(Announcement).count()).toBe(1);
    });

    it('ANNOUNCEMENTS izni olmayan yönetici 403; yalnızca bu izni olan yapabilir', async () => {
      const without = await communityWithAdmin(
        ALL_COMMUNITY_PERMISSIONS.filter(
          (permission) => permission !== CommunityPermission.Announcements,
        ),
      );
      const item = await createAnnouncement(
        ds(),
        without.community.id,
        without.admin.id,
      );
      for (const call of calls(item.id)) {
        const response = await send(without.base, call, without.cookie).expect(
          403,
        );
        expect(response.body).toMatchObject({
          code: 'COMMUNITY_PERMISSION_REQUIRED',
        });
      }

      const only = await communityWithAdmin([
        CommunityPermission.Announcements,
      ]);
      await http()
        .post(only.base)
        .set('Cookie', only.cookie)
        .send(validBody())
        .expect(201);
    });

    it("A'nın yöneticisi kendi adresinde B'nin duyuru kimliğini kullanamaz: 404, duyuru değişmez", async () => {
      const a = await communityWithAdmin();
      const b = await communityWithAdmin();
      const item = await createAnnouncement(ds(), b.community.id, b.admin.id);

      for (const id of [item.id, randomUUID(), 'bozuk-kimlik']) {
        for (const call of calls(id).slice(2)) {
          await send(a.base, call, a.cookie).expect(404);
        }
      }
      expect(await reload(item.id)).toEqual(item);
    });
  });
});
