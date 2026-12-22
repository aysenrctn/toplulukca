import { randomUUID } from 'node:crypto';
import { jest } from '@jest/globals';
import request from 'supertest';
import type { Paginated } from '../src/common/utils/paginate.js';
import type { EventResponse } from '../src/modules/events/dto/event-responses.dto.js';
import {
  Event,
  EventLocationType,
  EventRegistrationRule,
  EventStatus,
} from '../src/modules/events/entities/event.entity.js';
import { CommunityPermission } from '../src/modules/memberships/community-permission.js';
import { MembershipStatus } from '../src/modules/memberships/entities/membership.entity.js';
import type {
  EventRegistrationListResponse,
  EventRegistrationResponse,
  MyRegistrationResponse,
} from '../src/modules/registrations/dto/registration-responses.dto.js';
import {
  EventRegistration,
  RegistrationStatus,
} from '../src/modules/registrations/entities/event-registration.entity.js';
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

const HOUR = 60 * 60 * 1000;
const hours = (h: number) => new Date(Date.now() + h * HOUR);

describe('Etkinlik kaydı ve katılım (US-08, US-09)', () => {
  let testApp: TestApp;
  const http = () => request(testApp.app.getHttpServer());
  const ds = () => testApp.dataSource;
  const registrations = () => ds().getRepository(EventRegistration);

  const verifiedUser = (overrides: Partial<User> = {}) =>
    createUser(ds(), { emailVerifiedAt: new Date(), ...overrides });

  async function signedIn(overrides: Partial<User> = {}) {
    const user = await verifiedUser(overrides);
    return { user, cookie: await sessionCookie(testApp.app, user) };
  }

  async function communityWithAdmin(
    permissions?: readonly CommunityPermission[],
  ) {
    const community = await createCommunity(ds());
    const { user: admin, cookie } = await signedIn();
    await createAdmin(ds(), community.id, admin.id, permissions);
    return { community, admin, cookie };
  }

  const save = (
    eventId: string,
    userId: string,
    overrides: Partial<EventRegistration> = {},
  ) =>
    registrations().save({
      eventId,
      userId,
      status: RegistrationStatus.Registered,
      ...overrides,
    });

  const register = (slug: string, cookie: string) =>
    http().post(`/api/v1/events/${slug}/registrations`).set('Cookie', cookie);

  const cancel = (slug: string, cookie: string) =>
    http()
      .delete(`/api/v1/events/${slug}/registrations/mine`)
      .set('Cookie', cookie);

  const mine = async (cookie: string, query = '') => {
    const response = await http()
      .get(`/api/v1/me/registrations${query}`)
      .set('Cookie', cookie)
      .expect(200);
    return response.body as Paginated<MyRegistrationResponse>;
  };

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  beforeEach(async () => {
    await truncateAllTables(ds());
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  describe('kayıt olma', () => {
    it('kayıt oluşur; yanıt etkinlik sayfasının güncel hâlidir', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id, {
        capacity: 3,
        locationType: EventLocationType.Online,
        locationText: null,
        onlineUrl: 'https://example.com/yayin',
      });
      const { user, cookie } = await signedIn();

      const body = (await register(event.slug, cookie).expect(201))
        .body as EventResponse;

      expect(body).toMatchObject({
        slug: event.slug,
        remainingSpots: 2,
        onlineUrl: 'https://example.com/yayin',
        viewer: {
          registrationStatus: 'REGISTERED',
          canRegister: false,
          blockedReason: 'ALREADY_REGISTERED',
        },
      });
      expect(body).not.toHaveProperty('capacity');
      expect(body).not.toHaveProperty('registeredCount');
      expect(await registrations().find()).toEqual([
        expect.objectContaining({
          eventId: event.id,
          userId: user.id,
          status: RegistrationStatus.Registered,
          attended: null,
        }),
      ]);
    });

    it('oturum yoksa 401; satır oluşmaz', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id);

      await http()
        .post(`/api/v1/events/${event.slug}/registrations`)
        .expect(401);
      expect(await registrations().count()).toBe(0);
    });

    it('e-postası doğrulanmamış kullanıcı kayıt olamaz: 403 (12.2 #38)', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id);
      const { cookie } = await signedIn({ emailVerifiedAt: null });

      const response = await register(event.slug, cookie).expect(403);
      expect(response.body).toMatchObject({ code: 'EMAIL_NOT_VERIFIED' });
      expect(await registrations().count()).toBe(0);
    });

    it('ikinci kayıt 409 ALREADY_REGISTERED (12.2 #8)', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id);
      const { cookie } = await signedIn();
      await register(event.slug, cookie).expect(201);

      const response = await register(event.slug, cookie).expect(409);
      expect(response.body).toMatchObject({ code: 'ALREADY_REGISTERED' });
      expect(await registrations().count()).toBe(1);
    });

    it('aynı kişinin aynı anda gelen iki isteğinden tek kayıt çıkar', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id);
      const { cookie } = await signedIn();

      const results = await Promise.all([
        register(event.slug, cookie),
        register(event.slug, cookie),
      ]);

      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      expect(await registrations().count()).toBe(1);
    });

    it('üye olmayan MEMBERS_ONLY etkinliğe kayıt olamaz; üye olur (12.2 #9)', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id, {
        registrationRule: EventRegistrationRule.MembersOnly,
      });
      const stranger = await signedIn();
      const pending = await signedIn();
      await createMembership(ds(), community.id, pending.user.id, {
        status: MembershipStatus.Pending,
      });
      const otherMember = await signedIn();
      const other = await createCommunity(ds());
      await createMembership(ds(), other.id, otherMember.user.id);
      const member = await signedIn();
      await createMembership(ds(), community.id, member.user.id);

      for (const { cookie } of [stranger, pending, otherMember]) {
        const response = await register(event.slug, cookie).expect(403);
        expect(response.body).toMatchObject({ code: 'MEMBERS_ONLY_EVENT' });
      }
      await register(event.slug, member.cookie).expect(201);
      expect(await registrations().count()).toBe(1);
    });

    it('taslak, pasif topluluk, olmayan ve bozuk slug aynı 404', async () => {
      const community = await createCommunity(ds());
      const draft = await createEvent(ds(), community.id, {
        status: EventStatus.Draft,
      });
      const inactive = await createCommunity(ds(), { isActive: false });
      const hidden = await createEvent(ds(), inactive.id);
      const { cookie } = await signedIn();

      for (const slug of [draft.slug, hidden.slug, 'yok-boyle', 'A%00b']) {
        const response = await register(slug, cookie).expect(404);
        expect(response.body).toMatchObject({ code: 'NOT_FOUND' });
      }
      expect(await registrations().count()).toBe(0);
    });

    it('iptal edilmiş etkinlik 409 EVENT_NOT_OPEN', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id, {
        status: EventStatus.Cancelled,
      });
      const { cookie } = await signedIn();

      const response = await register(event.slug, cookie).expect(409);
      expect(response.body).toMatchObject({ code: 'EVENT_NOT_OPEN' });
    });

    describe('saat sınırları', () => {
      afterEach(() => {
        jest.useRealTimers();
      });

      /** Yalnızca saat sabitlenir; zamanlayıcılar ve ağ gerçek çalışır. */
      const setClock = (now: Date) =>
        jest.useFakeTimers({
          now,
          doNotFake: [
            'hrtime',
            'nextTick',
            'performance',
            'queueMicrotask',
            'setImmediate',
            'clearImmediate',
            'setInterval',
            'clearInterval',
            'setTimeout',
            'clearTimeout',
          ],
        });

      it('son kayıt anında kayıt olunur, bir saniye sonra olunmaz (12.2 #25)', async () => {
        const deadline = hours(1);
        const community = await createCommunity(ds());
        const event = await createEvent(ds(), community.id, {
          startsAt: hours(3),
          endsAt: hours(5),
          registrationDeadline: deadline,
        });
        const first = await signedIn();
        const second = await signedIn();

        setClock(deadline);
        await register(event.slug, first.cookie).expect(201);
        setClock(new Date(deadline.getTime() + 1000));
        const response = await register(event.slug, second.cookie).expect(409);
        expect(response.body).toMatchObject({ code: 'REGISTRATION_CLOSED' });
      });

      it('etkinliğin başladığı anda kayıt ve iptal kapanır (12.2 #26)', async () => {
        const startsAt = hours(1);
        const community = await createCommunity(ds());
        const event = await createEvent(ds(), community.id, {
          startsAt,
          endsAt: hours(3),
        });
        const first = await signedIn();
        const second = await signedIn();

        setClock(new Date(startsAt.getTime() - 1));
        await register(event.slug, first.cookie).expect(201);
        setClock(startsAt);
        const late = await register(event.slug, second.cookie).expect(409);
        expect(late.body).toMatchObject({ code: 'REGISTRATION_CLOSED' });
        const cancelled = await cancel(event.slug, first.cookie).expect(409);
        expect(cancelled.body).toMatchObject({ code: 'REGISTRATION_CLOSED' });
        expect(
          await registrations().countBy({
            status: RegistrationStatus.Registered,
          }),
        ).toBe(1);
      });
    });
  });

  describe('kontenjan', () => {
    it('son yere aynı anda iki istek: biri 201, diğeri 409 EVENT_FULL (12.2 #7)', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id, { capacity: 1 });
      const [first, second] = await Promise.all([signedIn(), signedIn()]);

      const results = await Promise.all([
        register(event.slug, first.cookie),
        register(event.slug, second.cookie),
      ]);

      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      expect(results.find((r) => r.status === 409)?.body).toMatchObject({
        code: 'EVENT_FULL',
      });
      expect(await registrations().count()).toBe(1);
    });

    it('bağlantı havuzundan kalabalık istekte de kontenjan aşılmaz, istekler takılmaz', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id, { capacity: 5 });
      const people = await Promise.all(
        Array.from({ length: 30 }, () => signedIn()),
      );

      const results = await Promise.all(
        people.map(({ cookie }) => register(event.slug, cookie)),
      );

      const statuses = results.map((r) => r.status);
      expect(statuses.filter((s) => s === 201)).toHaveLength(5);
      expect(statuses.filter((s) => s === 409)).toHaveLength(25);
      expect(await registrations().count()).toBe(5);
    });

    it('kontenjan düşürülürken gelen kayıt kontenjanı aşamaz', async () => {
      const { community, cookie: adminCookie } = await communityWithAdmin();
      const event = await createEvent(ds(), community.id, { capacity: 2 });
      await save(event.id, (await verifiedUser()).id);
      const { cookie } = await signedIn();

      await Promise.all([
        register(event.slug, cookie),
        http()
          .patch(`/api/v1/manage/${community.slug}/events/${event.id}`)
          .set('Cookie', adminCookie)
          .send({ capacity: 1 }),
      ]);

      const { capacity } = await ds()
        .getRepository(Event)
        .findOneByOrFail({ id: event.id });
      expect(await registrations().count()).toBeLessThanOrEqual(
        capacity as number,
      );
    });

    it('iptal edilen kaydın yeri açılır; aynı kişi yeni satırla tekrar kayıt olur', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id, { capacity: 1 });
      const first = await signedIn();
      const second = await signedIn();
      await register(event.slug, first.cookie).expect(201);
      await register(event.slug, second.cookie).expect(409);

      await cancel(event.slug, first.cookie).expect(204);
      await register(event.slug, second.cookie).expect(201);
      await cancel(event.slug, second.cookie).expect(204);
      await register(event.slug, first.cookie).expect(201);

      const rows = await registrations().findBy({ userId: first.user.id });
      expect(rows.map((row) => row.status).sort()).toEqual([
        RegistrationStatus.Cancelled,
        RegistrationStatus.Registered,
      ]);
    });
  });

  describe('kaydını iptal etme', () => {
    it('satır silinmez, CANCELLED olur; başkasının kaydına dokunulmaz', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id);
      const { user, cookie } = await signedIn();
      const own = await save(event.id, user.id, { attended: true });
      const other = await save(event.id, (await verifiedUser()).id);

      await cancel(event.slug, cookie).expect(204);

      expect(
        await registrations().findOneByOrFail({ id: own.id }),
      ).toMatchObject({
        status: RegistrationStatus.Cancelled,
        cancelledAt: expect.any(Date) as Date,
        attended: null,
      });
      expect(
        await registrations().findOneByOrFail({ id: other.id }),
      ).toMatchObject({ status: RegistrationStatus.Registered });
    });

    it('son kayıt tarihi geçse de etkinlik başlayana kadar iptal edilir', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id, {
        registrationDeadline: hours(-1),
      });
      const { user, cookie } = await signedIn();
      await save(event.id, user.id);

      await cancel(event.slug, cookie).expect(204);
    });

    it('pasif toplulukta da iptal edilir', async () => {
      const community = await createCommunity(ds(), { isActive: false });
      const event = await createEvent(ds(), community.id);
      const { user, cookie } = await signedIn();
      await save(event.id, user.id);

      await cancel(event.slug, cookie).expect(204);
    });

    it('kaydı yoksa ya da zaten iptal ettiyse 404', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id);
      const { user, cookie } = await signedIn();
      await cancel(event.slug, cookie).expect(404);
      await save(event.id, user.id);
      await cancel(event.slug, cookie).expect(204);
      await cancel(event.slug, cookie).expect(404);
      await cancel('yok-boyle', cookie).expect(404);
    });

    it('iptal edilmiş etkinlikte kayıt yerinde kalır: 409', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id, {
        status: EventStatus.Cancelled,
      });
      const { user, cookie } = await signedIn();
      await save(event.id, user.id);

      const response = await cancel(event.slug, cookie).expect(409);
      expect(response.body).toMatchObject({ code: 'EVENT_NOT_OPEN' });
      expect(
        await registrations().countBy({
          status: RegistrationStatus.Registered,
        }),
      ).toBe(1);
    });
  });

  describe('GET /me/registrations', () => {
    it('yaklaşanlar en yakından, geçmişler en yeniden; süren etkinlik yaklaşanlarda', async () => {
      const community = await createCommunity(ds());
      const { user, cookie } = await signedIn();
      const at = async (title: string, start: number, end: number) => {
        const event = await createEvent(ds(), community.id, {
          title,
          startsAt: hours(start),
          endsAt: hours(end),
        });
        await save(event.id, user.id);
      };
      await at('Uzak', 100, 102);
      await at('Yakın', 10, 12);
      await at('Sürüyor', -1, 1);
      await at('Dün', -30, -28);
      await at('Eski', -300, -298);

      const upcoming = await mine(cookie);
      expect(upcoming.items.map((item) => item.title)).toEqual([
        'Sürüyor',
        'Yakın',
        'Uzak',
      ]);
      expect(upcoming.meta).toEqual({ page: 1, limit: 20, total: 3 });
      const past = await mine(cookie, '?when=past');
      expect(past.items.map((item) => item.title)).toEqual(['Dün', 'Eski']);
      const second = await mine(cookie, '?limit=1&page=2');
      expect(second.items.map((item) => item.title)).toEqual(['Yakın']);
      expect(second.meta.total).toBe(3);
    });

    it('yalnızca kendi aktif kayıtları; iptal edilen etkinlik durumuyla listede', async () => {
      const community = await createCommunity(ds());
      const { user, cookie } = await signedIn();
      const cancelledEvent = await createEvent(ds(), community.id, {
        status: EventStatus.Cancelled,
      });
      await save(cancelledEvent.id, user.id);
      const left = await createEvent(ds(), community.id);
      await save(left.id, user.id, {
        status: RegistrationStatus.Cancelled,
        cancelledAt: new Date(),
      });
      const others = await createEvent(ds(), community.id);
      await save(others.id, (await verifiedUser()).id);

      const { items } = await mine(cookie);

      expect(items).toHaveLength(1);
      expect(items[0]).toMatchObject({
        slug: cancelledEvent.slug,
        status: EventStatus.Cancelled,
        community: {
          name: community.name,
          slug: community.slug,
          brandColor: community.brandColor,
          isActive: true,
        },
      });
    });

    it('üyelere özel etkinliğin yeri kayıtlıya döner; pasif topluluk işaretlidir', async () => {
      const community = await createCommunity(ds(), { isActive: false });
      const event = await createEvent(ds(), community.id, {
        registrationRule: EventRegistrationRule.MembersOnly,
        locationText: 'Kulüp odası',
      });
      const { user, cookie } = await signedIn();
      await save(event.id, user.id);

      const { items } = await mine(cookie);
      expect(items[0]).toMatchObject({
        locationText: 'Kulüp odası',
        community: { isActive: false },
      });
    });

    it('oturum yoksa 401, hatalı when 400', async () => {
      await http().get('/api/v1/me/registrations').expect(401);
      const { cookie } = await signedIn();
      await http()
        .get('/api/v1/me/registrations?when=bugun')
        .set('Cookie', cookie)
        .expect(400);
    });
  });

  describe('yönetim: kayıt listesi', () => {
    const list = (communitySlug: string, eventId: string, cookie: string) =>
      http()
        .get(`/api/v1/manage/${communitySlug}/events/${eventId}/registrations`)
        .set('Cookie', cookie);

    it('ada göre (Türkçe), sayılarla; e-posta ve telefon dönmez, iptal edilen görünmez', async () => {
      const { community, cookie } = await communityWithAdmin();
      const event = await createEvent(ds(), community.id);
      const add = async (
        fullName: string,
        overrides: Partial<EventRegistration> = {},
      ) => save(event.id, (await verifiedUser({ fullName })).id, overrides);
      await add('Zeynep Ak', { attended: true });
      await add('Şule Er', { attended: false });
      await add('Çağla Su');
      await add('Cem Oz', { attended: true });
      await add('Sami Al');
      await add('Vazgeçen Kişi', {
        status: RegistrationStatus.Cancelled,
        cancelledAt: new Date(),
      });

      const body = (await list(community.slug, event.id, cookie).expect(200))
        .body as EventRegistrationListResponse;

      expect(body.items.map((item) => item.fullName)).toEqual([
        'Cem Oz',
        'Çağla Su',
        'Sami Al',
        'Şule Er',
        'Zeynep Ak',
      ]);
      expect(Object.keys(body.items[0]).sort()).toEqual([
        'attended',
        'fullName',
        'id',
        'registeredAt',
      ]);
      expect(body.counts).toEqual({
        registered: 5,
        attended: 2,
        notAttended: 1,
        unmarked: 2,
      });
      expect(body.meta).toEqual({ page: 1, limit: 20, total: 5 });

      const page = (
        await http()
          .get(
            `/api/v1/manage/${community.slug}/events/${event.id}/registrations?limit=2&page=2`,
          )
          .set('Cookie', cookie)
          .expect(200)
      ).body as EventRegistrationListResponse;
      expect(page.items.map((item) => item.fullName)).toEqual([
        'Sami Al',
        'Şule Er',
      ]);
      // Sayılar sayfaya değil etkinliğe aittir.
      expect(page.counts.registered).toBe(5);
    });

    it('başka topluluğun etkinliği, yöneticisi ve üyesi: 404; izinsiz yönetici: 403', async () => {
      const a = await communityWithAdmin();
      const b = await communityWithAdmin();
      const event = await createEvent(ds(), b.community.id);
      await list(a.community.slug, event.id, a.cookie).expect(404);
      await list(b.community.slug, event.id, a.cookie).expect(404);
      await list(b.community.slug, 'bozuk', b.cookie).expect(404);
      await list(b.community.slug, randomUUID(), b.cookie).expect(404);
      const member = await signedIn();
      await createMembership(ds(), b.community.id, member.user.id);
      await list(b.community.slug, event.id, member.cookie).expect(404);

      const limited = await signedIn();
      await createAdmin(ds(), b.community.id, limited.user.id, [
        CommunityPermission.Members,
      ]);
      const response = await list(
        b.community.slug,
        event.id,
        limited.cookie,
      ).expect(403);
      expect(response.body).toMatchObject({
        code: 'COMMUNITY_PERMISSION_REQUIRED',
      });
    });
  });

  describe('yönetim: katılım işaretleme', () => {
    const mark = (
      communitySlug: string,
      eventId: string,
      registrationId: string,
      cookie: string,
      body: object = { attended: true },
    ) =>
      http()
        .patch(
          `/api/v1/manage/${communitySlug}/events/${eventId}/registrations/${registrationId}/attendance`,
        )
        .set('Cookie', cookie)
        .send(body);

    const startedEvent = (communityId: string) =>
      createEvent(ds(), communityId, {
        startsAt: hours(-1),
        endsAt: hours(1),
      });

    it('işaretlenir, düzeltilir, kaldırılır; kimin işaretlediği saklanır', async () => {
      const { community, admin, cookie } = await communityWithAdmin();
      const event = await startedEvent(community.id);
      const attendee = await verifiedUser({ fullName: 'Deniz Kaya' });
      const { id } = await save(event.id, attendee.id);
      const row = () => registrations().findOneByOrFail({ id });

      const body = (
        await mark(community.slug, event.id, id, cookie).expect(200)
      ).body as EventRegistrationResponse;
      expect(body).toEqual({
        id,
        fullName: 'Deniz Kaya',
        registeredAt: expect.any(String) as string,
        attended: true,
      });
      expect(await row()).toMatchObject({
        attended: true,
        attendanceMarkedById: admin.id,
        attendanceMarkedAt: expect.any(Date) as Date,
      });

      await mark(community.slug, event.id, id, cookie, {
        attended: false,
      }).expect(200);
      expect((await row()).attended).toBe(false);

      await mark(community.slug, event.id, id, cookie, {
        attended: null,
      }).expect(200);
      expect(await row()).toMatchObject({
        attended: null,
        attendanceMarkedById: null,
        attendanceMarkedAt: null,
      });
    });

    it('attended zorunlu ve boolean ya da null olmalı', async () => {
      const { community, cookie } = await communityWithAdmin();
      const event = await startedEvent(community.id);
      const { id } = await save(event.id, (await verifiedUser()).id);

      for (const body of [{}, { attended: 'true' }, { attended: 1 }]) {
        const response = await mark(
          community.slug,
          event.id,
          id,
          cookie,
          body,
        ).expect(400);
        expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' });
      }
    });

    it('etkinlik gününden önce ve iptal edilmiş etkinlikte 409 ATTENDANCE_NOT_OPEN', async () => {
      const { community, cookie } = await communityWithAdmin();
      const future = await createEvent(ds(), community.id);
      const cancelled = await createEvent(ds(), community.id, {
        status: EventStatus.Cancelled,
        startsAt: hours(-1),
        endsAt: hours(1),
      });
      for (const event of [future, cancelled]) {
        const { id } = await save(event.id, (await verifiedUser()).id);
        const response = await mark(
          community.slug,
          event.id,
          id,
          cookie,
        ).expect(409);
        expect(response.body).toMatchObject({ code: 'ATTENDANCE_NOT_OPEN' });
        expect((await registrations().findOneByOrFail({ id })).attended).toBe(
          null,
        );
      }
    });

    it('iptal edilmiş kayıtta 409 REGISTRATION_NOT_ACTIVE', async () => {
      const { community, cookie } = await communityWithAdmin();
      const event = await startedEvent(community.id);
      const { id } = await save(event.id, (await verifiedUser()).id, {
        status: RegistrationStatus.Cancelled,
        cancelledAt: new Date(),
      });

      const response = await mark(community.slug, event.id, id, cookie).expect(
        409,
      );
      expect(response.body).toMatchObject({ code: 'REGISTRATION_NOT_ACTIVE' });
    });

    it('kimlik zinciri: başka topluluğun ya da başka etkinliğin kaydı 404, değişmez (12.2 #33, #34)', async () => {
      const a = await communityWithAdmin();
      const b = await communityWithAdmin();
      const first = await startedEvent(a.community.id);
      const second = await startedEvent(a.community.id);
      const foreign = await startedEvent(b.community.id);
      const inSecond = await save(second.id, (await verifiedUser()).id);
      const inForeign = await save(foreign.id, (await verifiedUser()).id);
      const { slug } = a.community;

      await mark(slug, first.id, inForeign.id, a.cookie).expect(404);
      await mark(slug, foreign.id, inForeign.id, a.cookie).expect(404);
      await mark(slug, first.id, inSecond.id, a.cookie).expect(404);
      await mark(slug, first.id, 'bozuk', a.cookie).expect(404);
      await mark(slug, 'bozuk', inSecond.id, a.cookie).expect(404);
      await mark(b.community.slug, foreign.id, inForeign.id, a.cookie).expect(
        404,
      );

      for (const { id } of [inSecond, inForeign]) {
        expect((await registrations().findOneByOrFail({ id })).attended).toBe(
          null,
        );
      }
    });

    it('EVENTS izni olmayan yönetici işaretleyemez: 403', async () => {
      const { community, cookie } = await communityWithAdmin([
        CommunityPermission.Members,
      ]);
      const event = await startedEvent(community.id);
      const { id } = await save(event.id, (await verifiedUser()).id);

      await mark(community.slug, event.id, id, cookie).expect(403);
      expect((await registrations().findOneByOrFail({ id })).attended).toBe(
        null,
      );
    });
  });
});
