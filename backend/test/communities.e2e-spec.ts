import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { SESSION_COOKIE } from '../src/common/session/session.constants.js';
import type { ApplicationQuestion } from '../src/modules/communities/application-question.js';
import { Community } from '../src/modules/communities/entities/community.entity.js';
import { EventStatus } from '../src/modules/events/entities/event.entity.js';
import { CommunityPermission } from '../src/modules/memberships/community-permission.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from '../src/modules/memberships/entities/membership.entity.js';
import type { User } from '../src/modules/users/entities/user.entity.js';
import { sessionCookie } from './utils/auth.js';
import { truncateAllTables } from './utils/database.js';
import {
  createAdmin,
  createCommunity,
  createEvent,
  createMembership,
  createUser,
} from './utils/factories.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('Topluluklar', () => {
  let testApp: TestApp;
  const http = () => request(testApp.app.getHttpServer());
  const ds = () => testApp.dataSource;

  async function signedIn(overrides: Partial<User> = {}) {
    const user = await createUser(ds(), {
      emailVerifiedAt: new Date(),
      ...overrides,
    });
    return { user, cookie: await sessionCookie(testApp.app, user) };
  }

  /** Verilen izinlerle yeni bir yönetici. */
  async function adminOf(
    community: Community,
    permissions?: CommunityPermission[],
  ) {
    const session = await signedIn();
    await createAdmin(ds(), community.id, session.user.id, permissions);
    return session;
  }

  const page = (slug: string, cookie?: string) => {
    const req = http().get(`/api/v1/communities/${slug}`);
    return cookie ? req.set('Cookie', cookie) : req;
  };
  const overview = (cookie: string, slug: string) =>
    http().get(`/api/v1/manage/${slug}/overview`).set('Cookie', cookie);
  const patch = (cookie: string, slug: string, body: object) =>
    http()
      .patch(`/api/v1/manage/${slug}/community`)
      .set('Cookie', cookie)
      .send(body);
  const reload = (id: string) =>
    ds().getRepository(Community).findOneByOrFail({ id });

  beforeAll(async () => {
    testApp = await createTestApp();
    await truncateAllTables(ds());
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  describe('GET /communities/:slug', () => {
    it('ziyaretçiye topluluk sayfasını döner; viewer null, yalnızca onaylı üyeler sayılır', async () => {
      const questions = [
        { id: randomUUID(), text: 'Neden katılmak istiyorsun?' },
      ];
      const community = await createCommunity(ds(), {
        name: 'Kordon Doğa Yürüyüşleri',
        shortDescription: 'Hafta sonu yürüyüşleri.',
        description: 'Her hafta sonu birlikte yürüyoruz.',
        city: 'İzmir',
        category: 'spor-doga',
        brandColor: 'mint',
        audience: 'Herkes',
        joinCondition: 'Başvuru',
        meetingFrequency: 'Haftada bir',
        applicationQuestions: questions,
      });
      await createAdmin(ds(), community.id, (await createUser(ds())).id);
      await createMembership(ds(), community.id, (await createUser(ds())).id);
      for (const status of [
        MembershipStatus.Pending,
        MembershipStatus.Rejected,
        MembershipStatus.Left,
      ]) {
        const user = await createUser(ds());
        await createMembership(ds(), community.id, user.id, { status });
      }

      const response = await page(community.slug).expect(200);

      expect(response.body).toEqual({
        id: community.id,
        slug: community.slug,
        name: 'Kordon Doğa Yürüyüşleri',
        shortDescription: 'Hafta sonu yürüyüşleri.',
        description: 'Her hafta sonu birlikte yürüyoruz.',
        city: 'İzmir',
        category: 'spor-doga',
        coverImageUrl: null,
        brandColor: 'mint',
        audience: 'Herkes',
        joinCondition: 'Başvuru',
        meetingFrequency: 'Haftada bir',
        memberCount: 2,
        applicationQuestions: questions,
        viewer: null,
      });
    });

    it('oturum varsa viewer bloğu kullanıcının durumunu taşır', async () => {
      const community = await createCommunity(ds());
      const viewerOf = async (overrides: Partial<Membership> | null) => {
        const { user, cookie } = await signedIn();
        const membership = overrides
          ? await createMembership(ds(), community.id, user.id, overrides)
          : null;
        const response = await page(community.slug, cookie).expect(200);
        return {
          viewer: (response.body as { viewer: unknown }).viewer,
          appliedAt: membership?.createdAt.toISOString() ?? null,
        };
      };

      const pending = await viewerOf({ status: MembershipStatus.Pending });
      const admin = await viewerOf({ role: MembershipRole.Admin });
      const rejected = await viewerOf({ status: MembershipStatus.Rejected });
      const left = await viewerOf({ status: MembershipStatus.Left });
      const none = await viewerOf(null);

      expect(pending.viewer).toEqual({
        membershipStatus: 'PENDING',
        role: null,
        appliedAt: pending.appliedAt,
      });
      expect(admin.viewer).toEqual({
        membershipStatus: 'APPROVED',
        role: 'ADMIN',
        appliedAt: admin.appliedAt,
      });
      expect(rejected.viewer).toEqual({
        membershipStatus: 'REJECTED',
        role: null,
        appliedAt: rejected.appliedAt,
      });
      const NONE = { membershipStatus: 'NONE', role: null, appliedAt: null };
      expect(left.viewer).toEqual(NONE);
      expect(none.viewer).toEqual(NONE);
    });

    it('biçimi bozuk adres 500 değil 404 döner', async () => {
      for (const slug of ['a%00b', 'Buyuk-Harf', 'bosluk%20var', '-tire-']) {
        const response = await page(slug).expect(404);
        expect(response.body).toMatchObject({ code: 'NOT_FOUND' });
      }
    });

    it('geçersiz oturum cookie ziyaretçi gibi ele alınır', async () => {
      const community = await createCommunity(ds());

      const response = await page(
        community.slug,
        `${SESSION_COOKIE}=bozuk.token.degeri`,
      ).expect(200);

      expect(response.body).toMatchObject({ viewer: null });
    });

    it('pasif topluluk, kendi yöneticisine bile, olmayan toplulukla aynı 404 yanıtını verir', async () => {
      const inactive = await createCommunity(ds(), { isActive: false });
      const admin = await adminOf(inactive);

      const unknown = await page('boyle-bir-topluluk-yok').expect(404);
      const asVisitor = await page(inactive.slug).expect(404);
      const asAdmin = await page(inactive.slug, admin.cookie).expect(404);

      expect(unknown.body).toMatchObject({ code: 'NOT_FOUND' });
      expect(asVisitor.body).toEqual(unknown.body);
      expect(asAdmin.body).toEqual(unknown.body);
    });
  });

  describe('GET /manage/:communitySlug/overview', () => {
    const hours = (count: number) => new Date(Date.now() + count * 3_600_000);

    it('bütün izinlere sahip yöneticiye üye sayısını, bekleyen başvuruları ve yaklaşan etkinlikleri döner', async () => {
      const community = await createCommunity(ds());
      const other = await createCommunity(ds());
      const admin = await adminOf(community);
      await createMembership(ds(), community.id, (await createUser(ds())).id);
      const oldest = await createMembership(
        ds(),
        community.id,
        (await createUser(ds())).id,
        {
          status: MembershipStatus.Pending,
          createdAt: new Date('2026-12-01T08:00:00Z'),
        },
      );
      await createMembership(ds(), community.id, (await createUser(ds())).id, {
        status: MembershipStatus.Pending,
      });
      await createMembership(ds(), other.id, (await createUser(ds())).id, {
        status: MembershipStatus.Pending,
        createdAt: new Date('2026-11-01T08:00:00Z'),
      });
      const later = await createEvent(ds(), community.id, {
        title: 'Sonraki',
        startsAt: hours(48),
        endsAt: hours(50),
      });
      const draft = await createEvent(ds(), community.id, {
        title: 'Taslak',
        startsAt: hours(24),
        endsAt: hours(26),
        status: EventStatus.Draft,
      });
      const ongoing = await createEvent(ds(), community.id, {
        title: 'Şu an süren',
        startsAt: hours(-1),
        endsAt: hours(1),
      });
      await createEvent(ds(), community.id, {
        title: 'Geçmiş',
        startsAt: hours(-48),
        endsAt: hours(-46),
      });
      await createEvent(ds(), community.id, {
        title: 'İptal',
        startsAt: hours(12),
        endsAt: hours(14),
        status: EventStatus.Cancelled,
      });
      await createEvent(ds(), other.id, { title: 'Başka topluluğun' });

      const response = await overview(admin.cookie, community.slug).expect(200);

      expect(response.body).toEqual({
        memberCount: 2,
        applications: {
          pendingCount: 2,
          oldestPendingAppliedAt: oldest.createdAt.toISOString(),
        },
        upcomingEvents: [
          {
            slug: ongoing.slug,
            title: 'Şu an süren',
            startsAt: ongoing.startsAt.toISOString(),
            status: 'PUBLISHED',
          },
          {
            slug: draft.slug,
            title: 'Taslak',
            startsAt: draft.startsAt.toISOString(),
            status: 'DRAFT',
          },
          {
            slug: later.slug,
            title: 'Sonraki',
            startsAt: later.startsAt.toISOString(),
            status: 'PUBLISHED',
          },
        ],
      });
    });

    it('izni olmayan bölümün sayıları dönmez', async () => {
      const community = await createCommunity(ds());
      await createMembership(ds(), community.id, (await createUser(ds())).id, {
        status: MembershipStatus.Pending,
      });
      await createEvent(ds(), community.id);
      const onlyMembers = await adminOf(community, [
        CommunityPermission.Members,
      ]);
      const onlyEvents = await adminOf(community, [CommunityPermission.Events]);
      const neither = await adminOf(community, [
        CommunityPermission.Announcements,
        CommunityPermission.Community,
        CommunityPermission.Admins,
      ]);

      const members = await overview(onlyMembers.cookie, community.slug).expect(
        200,
      );
      const events = await overview(onlyEvents.cookie, community.slug).expect(
        200,
      );
      const none = await overview(neither.cookie, community.slug).expect(200);

      expect(members.body).toMatchObject({
        applications: { pendingCount: 1 },
        upcomingEvents: null,
      });
      expect((events.body as { applications: unknown }).applications).toBe(
        null,
      );
      expect(
        (events.body as { upcomingEvents: unknown[] }).upcomingEvents,
      ).toHaveLength(1);
      expect(none.body).toEqual({
        memberCount: 3,
        applications: null,
        upcomingEvents: null,
      });
    });

    it('bekleyen başvuru ve etkinlik yoksa sıfır ve boş liste döner', async () => {
      const community = await createCommunity(ds());
      const admin = await adminOf(community);

      const response = await overview(admin.cookie, community.slug).expect(200);

      expect(response.body).toEqual({
        memberCount: 1,
        applications: { pendingCount: 0, oldestPendingAppliedAt: null },
        upcomingEvents: [],
      });
    });

    it('en fazla 5 yaklaşan etkinlik döner, en yakın önce', async () => {
      const community = await createCommunity(ds());
      const admin = await adminOf(community);
      for (let i = 7; i >= 1; i--) {
        await createEvent(ds(), community.id, {
          title: `Etkinlik ${i}`,
          startsAt: hours(i),
          endsAt: hours(i + 1),
        });
      }

      const response = await overview(admin.cookie, community.slug).expect(200);

      const titles = (
        response.body as { upcomingEvents: { title: string }[] }
      ).upcomingEvents.map((event) => event.title);
      expect(titles).toEqual([
        'Etkinlik 1',
        'Etkinlik 2',
        'Etkinlik 3',
        'Etkinlik 4',
        'Etkinlik 5',
      ]);
    });

    it('pasif topluluğun yöneticisi paneli kullanmaya devam eder', async () => {
      const inactive = await createCommunity(ds(), { isActive: false });
      const admin = await adminOf(inactive);

      await overview(admin.cookie, inactive.slug).expect(200);
      await http()
        .get(`/api/v1/manage/${inactive.slug}/members`)
        .set('Cookie', admin.cookie)
        .expect(200);
    });

    it('yönetici olmayan göremez: oturumsuz 401, üye ve başka topluluğun yöneticisi 404', async () => {
      const community = await createCommunity(ds());
      const other = await createCommunity(ds());
      const member = await signedIn();
      await createMembership(ds(), community.id, member.user.id);
      const otherAdmin = await adminOf(other);

      await http().get(`/api/v1/manage/${community.slug}/overview`).expect(401);
      await overview(member.cookie, community.slug).expect(404);
      await overview(otherAdmin.cookie, community.slug).expect(404);
    });
  });

  describe('GET /manage/:communitySlug/community', () => {
    const read = (cookie: string, slug: string) =>
      http().get(`/api/v1/manage/${slug}/community`).set('Cookie', cookie);

    it('düzenlenebilen alanları döner; PATCH yanıtıyla aynıdır', async () => {
      const community = await createCommunity(ds(), {
        city: 'Isparta',
        category: 'kariyer',
        joinCondition: 'Açık başvuru',
      });
      const admin = await adminOf(community, [CommunityPermission.Community]);
      const saved = await patch(admin.cookie, community.slug, {
        audience: 'Herkes',
        applicationQuestions: [{ text: 'Neden katılmak istiyorsun?' }],
      }).expect(200);

      const response = await read(admin.cookie, community.slug).expect(200);

      expect(response.body).toEqual(saved.body);
      expect(response.body).toEqual({
        shortDescription: community.shortDescription,
        description: community.description,
        city: 'Isparta',
        category: 'kariyer',
        brandColor: community.brandColor,
        audience: 'Herkes',
        joinCondition: 'Açık başvuru',
        meetingFrequency: null,
        applicationQuestions: [
          {
            id: expect.any(String) as string,
            text: 'Neden katılmak istiyorsun?',
          },
        ],
      });
    });

    it('pasif toplulukta da çalışır: yöneticisi bilgileri görüp düzenleyebilir', async () => {
      const community = await createCommunity(ds(), { isActive: false });
      const admin = await adminOf(community);

      await page(community.slug, admin.cookie).expect(404);
      const before = await read(admin.cookie, community.slug).expect(200);
      expect(before.body).toMatchObject({ city: 'Balıkesir' });

      await patch(admin.cookie, community.slug, { city: 'Van' }).expect(200);
      const after = await read(admin.cookie, community.slug).expect(200);
      expect(after.body).toMatchObject({ city: 'Van' });
    });

    it('oturumsuz 401, COMMUNITY izni olmayan yönetici 403, üye ve başka topluluğun yöneticisi 404', async () => {
      const community = await createCommunity(ds());
      const member = await signedIn();
      await createMembership(ds(), community.id, member.user.id);
      const otherAdmin = await adminOf(await createCommunity(ds()));
      const withoutPermission = await adminOf(community, [
        CommunityPermission.Members,
      ]);

      await http()
        .get(`/api/v1/manage/${community.slug}/community`)
        .expect(401);
      const denied = await read(
        withoutPermission.cookie,
        community.slug,
      ).expect(403);
      expect(denied.body).toMatchObject({
        code: 'COMMUNITY_PERMISSION_REQUIRED',
      });
      await read(member.cookie, community.slug).expect(404);
      await read(otherAdmin.cookie, community.slug).expect(404);
    });
  });

  describe('PATCH /manage/:communitySlug/community (başvuru soruları)', () => {
    type QuestionsBody = { applicationQuestions: ApplicationQuestion[] };

    it('soruları kaydeder, kimliklerini sunucu verir; sorular topluluk sayfasında görünür', async () => {
      const community = await createCommunity(ds());
      const admin = await adminOf(community, [CommunityPermission.Community]);

      const response = await patch(admin.cookie, community.slug, {
        applicationQuestions: [
          { text: '  Neden katılmak istiyorsun?  ' },
          { text: 'Hangi bölümdesin?' },
        ],
      }).expect(200);

      const { applicationQuestions } = response.body as QuestionsBody;
      expect(applicationQuestions).toEqual([
        {
          id: expect.stringMatching(UUID) as string,
          text: 'Neden katılmak istiyorsun?',
        },
        {
          id: expect.stringMatching(UUID) as string,
          text: 'Hangi bölümdesin?',
        },
      ]);
      expect(applicationQuestions[0].id).not.toBe(applicationQuestions[1].id);
      expect((await reload(community.id)).applicationQuestions).toEqual(
        applicationQuestions,
      );
      const publicPage = await page(community.slug).expect(200);
      expect(publicPage.body).toMatchObject({ applicationQuestions });
    });

    it('var olan sorunun kimliği korunur; yeni soru yeni kimlik alır, gönderilmeyen soru silinir', async () => {
      const kept = { id: randomUUID(), text: 'Eski metin' };
      const removed = { id: randomUUID(), text: 'Silinecek' };
      const community = await createCommunity(ds(), {
        applicationQuestions: [kept, removed],
      });
      const admin = await adminOf(community);
      const madeUpId = randomUUID();

      const response = await patch(admin.cookie, community.slug, {
        applicationQuestions: [
          { id: madeUpId, text: 'Kimliği uydurulmuş yeni soru' },
          { id: kept.id, text: 'Düzenlenmiş metin' },
        ],
      }).expect(200);

      const { applicationQuestions } = response.body as QuestionsBody;
      expect(applicationQuestions).toHaveLength(2);
      expect(applicationQuestions[0].text).toBe('Kimliği uydurulmuş yeni soru');
      expect(applicationQuestions[0].id).not.toBe(madeUpId);
      expect(applicationQuestions[1]).toEqual({
        id: kept.id,
        text: 'Düzenlenmiş metin',
      });
    });

    it('boş liste soruları kaldırır; boş gövde hiçbir şeyi değiştirmez', async () => {
      const questions = [{ id: randomUUID(), text: 'Soru' }];
      const community = await createCommunity(ds(), {
        applicationQuestions: questions,
      });
      const admin = await adminOf(community);

      const untouched = await patch(admin.cookie, community.slug, {}).expect(
        200,
      );
      expect(untouched.body).toMatchObject({
        applicationQuestions: questions,
      });
      expect((await reload(community.id)).applicationQuestions).toEqual(
        questions,
      );

      const cleared = await patch(admin.cookie, community.slug, {
        applicationQuestions: [],
      }).expect(200);
      expect(cleared.body).toMatchObject({ applicationQuestions: [] });
      expect((await reload(community.id)).applicationQuestions).toEqual([]);
    });

    it('geçersiz soru listesi 400 döner ve sorular değişmez', async () => {
      const existing = { id: randomUUID(), text: 'Mevcut soru' };
      const community = await createCommunity(ds(), {
        applicationQuestions: [existing],
      });
      const admin = await adminOf(community);
      const six = Array.from({ length: 6 }, (_, i) => ({ text: `Soru ${i}` }));

      const invalidBodies = [
        { applicationQuestions: six },
        { applicationQuestions: [{ text: '   ' }] },
        { applicationQuestions: [{ text: 'a'.repeat(201) }] },
        { applicationQuestions: [{ id: 'kimlik-degil', text: 'Soru' }] },
        { applicationQuestions: [{ text: 'Soru', required: false }] },
        { applicationQuestions: null },
        { applicationQuestions: 'soru' },
        {
          applicationQuestions: [
            { id: existing.id, text: 'Bir' },
            { id: existing.id, text: 'İki' },
          ],
        },
      ];
      for (const body of invalidBodies) {
        const response = await patch(admin.cookie, community.slug, body).expect(
          400,
        );
        expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' });
      }

      expect((await reload(community.id)).applicationQuestions).toEqual([
        existing,
      ]);
    });

    it('tam 5 soru ve 200 karakterlik soru kabul edilir', async () => {
      const community = await createCommunity(ds());
      const admin = await adminOf(community);
      const five = Array.from({ length: 5 }, (_, i) => ({
        text: i === 0 ? 'a'.repeat(200) : `Soru ${i}`,
      }));

      await patch(admin.cookie, community.slug, {
        applicationQuestions: five,
      }).expect(200);

      expect((await reload(community.id)).applicationQuestions).toHaveLength(5);
    });

    it('ad, adres ve aktiflik bu uçtan değiştirilemez', async () => {
      const community = await createCommunity(ds(), { name: 'Asıl Ad' });
      const admin = await adminOf(community);

      for (const body of [
        { name: 'Yeni Ad' },
        { slug: 'yeni-adres' },
        { isActive: false },
      ]) {
        await patch(admin.cookie, community.slug, body).expect(400);
      }

      expect(await reload(community.id)).toMatchObject({
        name: 'Asıl Ad',
        slug: community.slug,
        isActive: true,
      });
    });

    it('COMMUNITY izni olmayan yönetici soruları değiştiremez: 403', async () => {
      const community = await createCommunity(ds());
      const admin = await adminOf(community, [
        CommunityPermission.Members,
        CommunityPermission.Events,
        CommunityPermission.Announcements,
        CommunityPermission.Admins,
      ]);

      const response = await patch(admin.cookie, community.slug, {
        applicationQuestions: [{ text: 'Soru' }],
      }).expect(403);

      expect(response.body).toMatchObject({
        code: 'COMMUNITY_PERMISSION_REQUIRED',
      });
      expect((await reload(community.id)).applicationQuestions).toEqual([]);
    });

    it("A'nın yöneticisi B'nin sorularını değiştiremez: 404", async () => {
      const communityA = await createCommunity(ds());
      const communityB = await createCommunity(ds());
      const adminOfA = await adminOf(communityA);

      await patch(adminOfA.cookie, communityB.slug, {
        applicationQuestions: [{ text: 'Soru' }],
      }).expect(404);

      expect((await reload(communityB.id)).applicationQuestions).toEqual([]);
    });

    it('uçtan uca: yönetici soru ekler, öğrenci cevaplar, MEMBERS izinli yönetici cevabı görür; sonradan değişen soru eski başvuruyu bozmaz', async () => {
      const community = await createCommunity(ds());
      const admin = await adminOf(community);
      const applicant = await signedIn({ fullName: 'Başvuran Öğrenci' });

      const saved = await patch(admin.cookie, community.slug, {
        applicationQuestions: [{ text: 'Neden katılmak istiyorsun?' }],
      }).expect(200);
      const [question] = (saved.body as QuestionsBody).applicationQuestions;
      await http()
        .post(`/api/v1/communities/${community.slug}/applications`)
        .set('Cookie', applicant.cookie)
        .send({
          answers: [{ questionId: question.id, answer: 'Öğrenmek için.' }],
        })
        .expect(201);
      await patch(admin.cookie, community.slug, {
        applicationQuestions: [{ id: question.id, text: 'Değişen soru metni' }],
      }).expect(200);

      const list = await http()
        .get(`/api/v1/manage/${community.slug}/applications`)
        .set('Cookie', admin.cookie)
        .expect(200);

      expect(list.body).toMatchObject({
        items: [
          {
            applicant: { fullName: 'Başvuran Öğrenci' },
            answers: [
              {
                questionId: question.id,
                question: 'Neden katılmak istiyorsun?',
                answer: 'Öğrenmek için.',
              },
            ],
          },
        ],
      });
    });
  });

  describe('PATCH /manage/:communitySlug/community (sayfa bilgileri)', () => {
    it('gönderilen bütün alanları kaydeder; yanıt ve topluluk sayfası yeni hâlini gösterir', async () => {
      const community = await createCommunity(ds(), {
        applicationQuestions: [{ id: randomUUID(), text: 'Soru' }],
      });
      const admin = await adminOf(community, [CommunityPermission.Community]);
      const info = {
        shortDescription: 'Her hafta sonu doğa yürüyüşü.',
        description: 'İlk paragraf.\n\nİkinci paragraf.',
        city: 'İzmir',
        category: 'spor-doga',
        brandColor: 'mint',
        audience: 'Yürümeyi seven herkes',
        joinCondition: 'Başvuru ve onay',
        meetingFrequency: 'Haftada bir',
      };

      const response = await patch(admin.cookie, community.slug, {
        ...info,
        shortDescription: `  ${info.shortDescription}  `,
      }).expect(200);

      const expected = {
        ...info,
        applicationQuestions: community.applicationQuestions,
      };
      expect(response.body).toEqual(expected);
      const publicPage = await page(community.slug).expect(200);
      expect(publicPage.body).toMatchObject(expected);
    });

    it('yalnızca gönderilen alan değişir', async () => {
      const community = await createCommunity(ds(), {
        audience: 'Herkes',
        meetingFrequency: 'Ayda bir',
      });
      const admin = await adminOf(community);
      const before = await reload(community.id);

      await patch(admin.cookie, community.slug, { brandColor: 'pink' }).expect(
        200,
      );

      const { updatedAt: _before, ...unchanged } = before;
      expect(await reload(community.id)).toMatchObject({
        ...unchanged,
        brandColor: 'pink',
      });
    });

    it('isteğe bağlı satırlar null ya da boş metinle silinir', async () => {
      const community = await createCommunity(ds(), {
        audience: 'Herkes',
        joinCondition: 'Başvuru',
        meetingFrequency: 'Ayda bir',
      });
      const admin = await adminOf(community);

      await patch(admin.cookie, community.slug, {
        audience: null,
        joinCondition: '   ',
      }).expect(200);

      expect(await reload(community.id)).toMatchObject({
        audience: null,
        joinCondition: null,
        meetingFrequency: 'Ayda bir',
      });
    });

    it('şehir ve kategori değişince topluluk yeni değerleriyle bulunur, eskileriyle bulunmaz', async () => {
      const community = await createCommunity(ds(), {
        name: 'Taşınan Topluluk',
        city: 'Uşak',
        category: 'teknoloji',
      });
      const admin = await adminOf(community);
      const found = async (q: string) => {
        const response = await http()
          .get('/api/v1/communities')
          .query({ q })
          .expect(200);
        return (response.body as { items: { slug: string }[] }).items.some(
          (item) => item.slug === community.slug,
        );
      };
      expect(await found('tasinan topluluk usak teknoloji')).toBe(true);

      await patch(admin.cookie, community.slug, {
        city: 'Iğdır',
        category: 'denizcilik',
      }).expect(200);

      expect(await found('TAŞINAN TOPLULUK IĞDIR DENİZCİLİK')).toBe(true);
      expect(await found('tasinan topluluk usak')).toBe(false);
    });

    it('aynı anda biri şehri, diğeri kategoriyi değiştirirse ikisi de arama metnine girer', async () => {
      const community = await createCommunity(ds(), {
        name: 'Yarış',
        city: 'Uşak',
        category: 'teknoloji',
      });
      const first = await adminOf(community);
      const second = await adminOf(community);

      // Satır kilidi olmasaydı ikisi de eski satırı okur, son yazan diğerini ezerdi.
      for (const [city, category] of [
        ['Van', 'kariyer'],
        ['Bolu', 'denizcilik'],
        ['Kars', 'teknoloji'],
        ['Ordu', 'kariyer'],
      ]) {
        await Promise.all([
          patch(first.cookie, community.slug, { city }).expect(200),
          patch(second.cookie, community.slug, { category }).expect(200),
        ]);
        expect((await reload(community.id)).searchText).toBe(
          `yaris ${city.toLowerCase()} ${category}`,
        );
      }
    });

    it('geçersiz değerler 400 döner ve hiçbir alan değişmez', async () => {
      const community = await createCommunity(ds());
      const admin = await adminOf(community);
      const before = await reload(community.id);

      for (const [field, value] of [
        ['shortDescription', '   '],
        ['shortDescription', null],
        ['shortDescription', 'a'.repeat(161)],
        ['shortDescription', 'iki\nsatır'],
        ['description', ''],
        ['description', null],
        ['description', 'a'.repeat(3001)],
        ['description', 'nul\u0000karakteri'],
        ['city', 'Atlantis'],
        ['city', 'izmir'],
        ['city', null],
        ['category', 'Teknoloji'],
        ['category', null],
        ['brandColor', '#ff0000'],
        ['brandColor', null],
        ['audience', 'a'.repeat(121)],
        ['joinCondition', 42],
        ['meetingFrequency', 'nul\u0000'],
        ['coverImageUrl', 'https://example.com/a.png'],
        ['searchText', 'elle'],
      ] as [string, unknown][]) {
        // Geçerli bir alan da gönderilir: biri hatalıysa hiçbiri kaydedilmemeli.
        const response = await patch(admin.cookie, community.slug, {
          ...(field === 'brandColor' ? {} : { brandColor: 'coral' }),
          [field]: value,
        }).expect(400);
        expect(response.body).toMatchObject({
          code: 'VALIDATION_ERROR',
          details: [{ field }],
        });
      }

      expect(await reload(community.id)).toEqual(before);
    });

    it('yetkisiz istek değiştiremez: oturumsuz 401, izni olmayan yönetici 403, üye ve başka topluluğun yöneticisi 404', async () => {
      const community = await createCommunity(ds());
      const member = await signedIn();
      await createMembership(ds(), community.id, member.user.id);
      const otherAdmin = await adminOf(await createCommunity(ds()));
      const withoutPermission = await adminOf(community, [
        CommunityPermission.Members,
      ]);
      const body = { city: 'Van' };

      await http()
        .patch(`/api/v1/manage/${community.slug}/community`)
        .send(body)
        .expect(401);
      const denied = await patch(
        withoutPermission.cookie,
        community.slug,
        body,
      ).expect(403);
      expect(denied.body).toMatchObject({
        code: 'COMMUNITY_PERMISSION_REQUIRED',
      });
      await patch(member.cookie, community.slug, body).expect(404);
      await patch(otherAdmin.cookie, community.slug, body).expect(404);

      expect((await reload(community.id)).city).toBe('Balıkesir');
    });
  });
});
