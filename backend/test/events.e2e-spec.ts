import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { Paginated } from '../src/common/utils/paginate.js';
import type {
  EventListItemResponse,
  EventResponse,
  ManagedEventResponse,
} from '../src/modules/events/dto/event-responses.dto.js';
import {
  Event,
  EventLocationType,
  EventRegistrationRule,
  EventStatus,
} from '../src/modules/events/entities/event.entity.js';
import { CommunityPermission } from '../src/modules/memberships/community-permission.js';
import { MembershipStatus } from '../src/modules/memberships/entities/membership.entity.js';
import {
  Notification,
  NotificationType,
} from '../src/modules/notifications/entities/notification.entity.js';
import {
  EventRegistration,
  RegistrationStatus,
} from '../src/modules/registrations/entities/event-registration.entity.js';
import type { User } from '../src/modules/users/entities/user.entity.js';
import { sessionCookie } from './utils/auth.js';
import { truncateAllTables } from './utils/database.js';
import { expectDbError, PgErrorCode } from './utils/expect-db-error.js';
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

describe('Etkinlikler (US-02, US-07)', () => {
  let testApp: TestApp;
  const http = () => request(testApp.app.getHttpServer());
  const ds = () => testApp.dataSource;

  const verifiedUser = (overrides: Partial<User> = {}) =>
    createUser(ds(), { emailVerifiedAt: new Date(), ...overrides });

  const register = (eventId: string, userId: string) =>
    ds()
      .getRepository(EventRegistration)
      .save({ eventId, userId, status: RegistrationStatus.Registered });

  /** Topluluk + bütün izinleri olan yönetici + oturum çerezi. */
  async function communityWithAdmin(
    permissions?: readonly CommunityPermission[],
  ) {
    const community = await createCommunity(ds());
    const admin = await verifiedUser();
    await createAdmin(ds(), community.id, admin.id, permissions);
    return {
      community,
      admin,
      cookie: await sessionCookie(testApp.app, admin),
    };
  }

  const validBody = () => ({
    title: 'Açık Kaynak Katkı Günü',
    description: 'İlk katkını birlikte yapalım.\nBilgisayarını getir.',
    startsAt: hours(72).toISOString(),
    endsAt: hours(75).toISOString(),
    locationType: EventLocationType.InPerson,
    locationText: 'Kültür Merkezi, B salonu',
  });

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  beforeEach(async () => {
    await truncateAllTables(ds());
    testApp.mail.reset();
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  describe('yönetim: oluşturma', () => {
    it('taslak olarak oluşturur; slug başlıktan + kısa ekten üretilir', async () => {
      const { community, cookie } = await communityWithAdmin();

      const response = await http()
        .post(`/api/v1/manage/${community.slug}/events`)
        .set('Cookie', cookie)
        .send(validBody())
        .expect(201);
      const body = response.body as ManagedEventResponse;

      expect(body).toMatchObject({
        title: 'Açık Kaynak Katkı Günü',
        status: EventStatus.Draft,
        registrationRule: EventRegistrationRule.Open,
        capacity: null,
        registeredCount: 0,
        onlineUrl: null,
        cancelledAt: null,
      });
      expect(body.slug).toMatch(/^acik-kaynak-katki-gunu-[a-z0-9]{4}$/);
      const saved = await ds()
        .getRepository(Event)
        .findOneByOrFail({ id: body.id });
      expect(saved.searchText).toBe('acik kaynak katki gunu');
      expect(saved.communityId).toBe(community.id);
    });

    it('PUBLISHED ile hemen yayımlanır; aynı başlık farklı slug alır', async () => {
      const { community, cookie } = await communityWithAdmin();
      const create = () =>
        http()
          .post(`/api/v1/manage/${community.slug}/events`)
          .set('Cookie', cookie)
          .send({ ...validBody(), status: EventStatus.Published })
          .expect(201);

      const first = (await create()).body as ManagedEventResponse;
      const second = (await create()).body as ManagedEventResponse;

      expect(first.status).toBe(EventStatus.Published);
      expect(first.slug).not.toBe(second.slug);
    });

    it.each([
      ['bitiş başlangıçtan önce', { endsAt: hours(70).toISOString() }],
      ['bitiş başlangıca eşit', { endsAt: hours(72).toISOString() }],
      [
        'son kayıt başlangıçtan sonra',
        { registrationDeadline: hours(73).toISOString() },
      ],
      [
        'başlangıç geçmişte',
        { startsAt: hours(-1).toISOString(), endsAt: hours(1).toISOString() },
      ],
    ])('%s: 400 INVALID_DATE_RANGE (12.2 #27)', async (_case, override) => {
      const { community, cookie } = await communityWithAdmin();

      const response = await http()
        .post(`/api/v1/manage/${community.slug}/events`)
        .set('Cookie', cookie)
        .send({ ...validBody(), ...override })
        .expect(400);

      expect(response.body).toMatchObject({ code: 'INVALID_DATE_RANGE' });
      expect(await ds().getRepository(Event).count()).toBe(0);
    });

    it('yüz yüze etkinlikte yer, çevrim içinde https bağlantı zorunlu', async () => {
      const { community, cookie } = await communityWithAdmin();
      const post = (body: object) =>
        http()
          .post(`/api/v1/manage/${community.slug}/events`)
          .set('Cookie', cookie)
          .send({ ...validBody(), ...body });

      const noPlace = await post({ locationText: '  ' }).expect(400);
      expect(noPlace.body).toMatchObject({
        code: 'VALIDATION_ERROR',
        details: [{ field: 'locationText' }],
      });
      const noUrl = await post({
        locationType: EventLocationType.Online,
      }).expect(400);
      expect(noUrl.body).toMatchObject({
        details: [{ field: 'onlineUrl' }],
      });
      await post({
        locationType: EventLocationType.Online,
        onlineUrl: 'http://meet.example.com/x',
      }).expect(400);

      const online = await post({
        locationType: EventLocationType.Online,
        onlineUrl: 'https://meet.example.com/x',
      }).expect(201);
      // Diğer türün alanı saklanmaz.
      expect(online.body).toMatchObject({
        locationText: null,
        onlineUrl: 'https://meet.example.com/x',
      });
    });

    it('tanımsız alan, sıfır kontenjan ve CANCELLED durumu kabul edilmez', async () => {
      const { community, cookie } = await communityWithAdmin();
      const post = (body: object) =>
        http()
          .post(`/api/v1/manage/${community.slug}/events`)
          .set('Cookie', cookie)
          .send({ ...validBody(), ...body })
          .expect(400);

      await post({ communityId: randomUUID() });
      await post({ capacity: 0 });
      await post({ status: EventStatus.Cancelled });
      await post({ slug: 'kendi-adresim' });
    });
  });

  describe('yönetim: program ve yanına alınacaklar', () => {
    const program = [
      { time: '09:30', text: 'Karşılama' },
      { time: '10:00', text: 'Atölye' },
    ];

    it('oluşturur; yönetimde ve üyelere özel etkinliğin herkese açık sayfasında döner', async () => {
      const { community, cookie } = await communityWithAdmin();

      const created = await http()
        .post(`/api/v1/manage/${community.slug}/events`)
        .set('Cookie', cookie)
        .send({
          ...validBody(),
          status: EventStatus.Published,
          registrationRule: EventRegistrationRule.MembersOnly,
          bring: '  Bilgisayar, şarj aleti  ',
          program: [{ time: '09:30', text: '  Karşılama ' }, program[1]],
        })
        .expect(201);
      const body = created.body as ManagedEventResponse;
      expect(body).toMatchObject({ bring: 'Bilgisayar, şarj aleti', program });

      const managed = await http()
        .get(`/api/v1/manage/${community.slug}/events/${body.id}`)
        .set('Cookie', cookie)
        .expect(200);
      expect(managed.body).toMatchObject({
        bring: 'Bilgisayar, şarj aleti',
        program,
      });
      const page = await http().get(`/api/v1/events/${body.slug}`).expect(200);
      expect(page.body).toMatchObject({
        bring: 'Bilgisayar, şarj aleti',
        program,
      });

      const list = await http().get('/api/v1/events').expect(200);
      const [item] = (list.body as Paginated<EventListItemResponse>).items;
      expect(item).not.toHaveProperty('program');
      expect(item).not.toHaveProperty('bring');
    });

    it('gönderilmezse, boş metin ya da boş liste gönderilirse null olur', async () => {
      const { community, cookie } = await communityWithAdmin();

      for (const fields of [{}, { bring: '  ', program: [] }]) {
        const response = await http()
          .post(`/api/v1/manage/${community.slug}/events`)
          .set('Cookie', cookie)
          .send({ ...validBody(), ...fields })
          .expect(201);
        expect(response.body).toMatchObject({ bring: null, program: null });
      }
    });

    it('PATCH: gönderilmeyen alan korunur, null siler; bildirim üretmez', async () => {
      const { community, cookie } = await communityWithAdmin();
      const event = await createEvent(ds(), community.id, {
        bring: 'Su',
        program,
      });
      await register(event.id, (await verifiedUser()).id);
      const patch = async (body: object) =>
        (
          await http()
            .patch(`/api/v1/manage/${community.slug}/events/${event.id}`)
            .set('Cookie', cookie)
            .send(body)
            .expect(200)
        ).body as ManagedEventResponse;

      expect(await patch({ title: 'Yeni başlık' })).toMatchObject({
        bring: 'Su',
        program,
      });
      const next = [{ time: '11:00', text: 'Tek adım' }];
      expect(await patch({ program: next, bring: 'Defter' })).toMatchObject({
        bring: 'Defter',
        program: next,
      });
      expect(await patch({ program: null, bring: null })).toMatchObject({
        bring: null,
        program: null,
      });
      expect(await ds().getRepository(Notification).count()).toBe(0);
    });

    it('sınırlar dahil: 20 adım, 120 ve 200 karakter kabul edilir', async () => {
      const { community, cookie } = await communityWithAdmin();

      await http()
        .post(`/api/v1/manage/${community.slug}/events`)
        .set('Cookie', cookie)
        .send({
          ...validBody(),
          bring: 'a'.repeat(200),
          program: Array.from({ length: 20 }, (_, i) => ({
            time: `${String(i).padStart(2, '0')}:00`,
            text: 'a'.repeat(120),
          })),
        })
        .expect(201);
    });

    it.each<[string, object]>([
      ['bring 201 karakter', { bring: 'a'.repeat(201) }],
      ['bring kontrol karakteri', { bring: 'a\u0000b' }],
      ['bring metin değil', { bring: 5 }],
      ['program liste değil', { program: { time: '09:00', text: 'a' } }],
      ['program adımı null', { program: [null] }],
      ['program adımı metin', { program: ['09:00'] }],
      ['saat biçimi 9:00', { program: [{ time: '9:00', text: 'a' }] }],
      ['saat 24:00', { program: [{ time: '24:00', text: 'a' }] }],
      ['saat yok', { program: [{ text: 'a' }] }],
      ['metin boş', { program: [{ time: '09:00', text: '  ' }] }],
      [
        'metin 121 karakter',
        { program: [{ time: '09:00', text: 'a'.repeat(121) }] },
      ],
      [
        'metinde kontrol karakteri',
        { program: [{ time: '09:00', text: 'a\u0000b' }] },
      ],
      ['fazladan alan', { program: [{ time: '09:00', text: 'a', x: 1 }] }],
      [
        'eşit saat',
        {
          program: [
            { time: '09:00', text: 'a' },
            { time: '09:00', text: 'b' },
          ],
        },
      ],
      ['azalan saat', { program: [...program].reverse() }],
      [
        '21 adım',
        {
          program: Array.from({ length: 21 }, (_, i) => ({
            time: `${String(i).padStart(2, '0')}:00`,
            text: 'a',
          })),
        },
      ],
    ])('%s: 400 VALIDATION_ERROR', async (_case, fields) => {
      const { community, cookie } = await communityWithAdmin();

      const response = await http()
        .post(`/api/v1/manage/${community.slug}/events`)
        .set('Cookie', cookie)
        .send({ ...validBody(), ...fields })
        .expect(400);
      expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' });
    });

    it.each(['[]', '{}', 'null'])(
      'veritabanı geçersiz programı reddeder: %s',
      async (value) => {
        const community = await createCommunity(ds());
        const event = await createEvent(ds(), community.id);

        await expectDbError(
          ds().query(`UPDATE events SET program = $2::jsonb WHERE id = $1`, [
            event.id,
            value,
          ]),
          PgErrorCode.CheckViolation,
          'CHK_events_program_steps',
        );
      },
    );
  });

  describe('yönetim: yetki ve topluluk ayrımı', () => {
    it('EVENTS izni olmayan yönetici 403, yönetici olmayan 404 alır', async () => {
      const { community, cookie } = await communityWithAdmin([
        CommunityPermission.Members,
      ]);
      const outsider = await verifiedUser();

      const denied = await http()
        .get(`/api/v1/manage/${community.slug}/events`)
        .set('Cookie', cookie)
        .expect(403);
      expect(denied.body).toMatchObject({
        code: 'COMMUNITY_PERMISSION_REQUIRED',
      });
      await http()
        .post(`/api/v1/manage/${community.slug}/events`)
        .set('Cookie', await sessionCookie(testApp.app, outsider))
        .send(validBody())
        .expect(404);
    });

    it("A'nın yöneticisi B'nin etkinliğine dokunamaz: 404 (12.2 #2)", async () => {
      const a = await communityWithAdmin();
      const b = await createCommunity(ds());
      const event = await createEvent(ds(), b.id);
      const base = `/api/v1/manage/${a.community.slug}/events/${event.id}`;

      await http().get(base).set('Cookie', a.cookie).expect(404);
      await http()
        .patch(base)
        .set('Cookie', a.cookie)
        .send({ title: 'Ele geçirildi' })
        .expect(404);
      await http().post(`${base}/publish`).set('Cookie', a.cookie).expect(404);
      await http().post(`${base}/cancel`).set('Cookie', a.cookie).expect(404);
      await http()
        .get(`/api/v1/manage/${a.community.slug}/events/bozuk-kimlik`)
        .set('Cookie', a.cookie)
        .expect(404);

      const unchanged = await ds()
        .getRepository(Event)
        .findOneByOrFail({ id: event.id });
      expect(unchanged.title).toBe(event.title);
      expect(unchanged.status).toBe(EventStatus.Published);
    });

    it('yönetim listesi taslakları da gösterir, yalnızca kendi topluluğunu', async () => {
      const { community, cookie } = await communityWithAdmin();
      const other = await createCommunity(ds());
      const draft = await createEvent(ds(), community.id, {
        status: EventStatus.Draft,
      });
      const published = await createEvent(ds(), community.id, {
        startsAt: hours(200),
        endsAt: hours(201),
      });
      await register(published.id, (await verifiedUser()).id);
      await createEvent(ds(), other.id);

      const response = await http()
        .get(`/api/v1/manage/${community.slug}/events`)
        .set('Cookie', cookie)
        .expect(200);
      const body = response.body as Paginated<ManagedEventResponse>;

      expect(body.meta.total).toBe(2);
      expect(body.items.map((item) => item.id)).toEqual([
        published.id,
        draft.id,
      ]);
      expect(body.items[0]).toMatchObject({ registeredCount: 1 });
    });
  });

  describe('yönetim: güncelleme', () => {
    it('yalnızca gönderilen alanlar değişir; slug sabit, arama metni yenilenir', async () => {
      const { community, cookie } = await communityWithAdmin();
      const event = await createEvent(ds(), community.id, { capacity: 10 });

      const response = await http()
        .patch(`/api/v1/manage/${community.slug}/events/${event.id}`)
        .set('Cookie', cookie)
        .send({ title: 'Yeni Başlık', capacity: null })
        .expect(200);

      expect(response.body).toMatchObject({
        title: 'Yeni Başlık',
        slug: event.slug,
        capacity: null,
        description: event.description,
      });
      const saved = await ds()
        .getRepository(Event)
        .findOneByOrFail({ id: event.id });
      expect(saved.searchText).toBe('yeni baslik');
    });

    it('5 kayıtlı etkinlikte kontenjan 4 olamaz, 5 olabilir (12.2 #31)', async () => {
      const { community, cookie } = await communityWithAdmin();
      const event = await createEvent(ds(), community.id, { capacity: 10 });
      for (let i = 0; i < 5; i++) {
        await register(event.id, (await verifiedUser()).id);
      }
      const patch = (capacity: number) =>
        http()
          .patch(`/api/v1/manage/${community.slug}/events/${event.id}`)
          .set('Cookie', cookie)
          .send({ capacity });

      const below = await patch(4).expect(409);
      expect(below.body).toMatchObject({
        code: 'CAPACITY_BELOW_REGISTRATIONS',
      });
      const equal = await patch(5).expect(200);
      expect(equal.body).toMatchObject({ capacity: 5, registeredCount: 5 });
    });

    it('başlamış ya da iptal edilmiş etkinlik değiştirilemez: 409 EVENT_NOT_EDITABLE', async () => {
      const { community, cookie } = await communityWithAdmin();
      const started = await createEvent(ds(), community.id, {
        startsAt: hours(-1),
        endsAt: hours(1),
      });
      const cancelled = await createEvent(ds(), community.id, {
        status: EventStatus.Cancelled,
      });

      for (const event of [started, cancelled]) {
        const response = await http()
          .patch(`/api/v1/manage/${community.slug}/events/${event.id}`)
          .set('Cookie', cookie)
          .send({ title: 'Değişiklik' })
          .expect(409);
        expect(response.body).toMatchObject({ code: 'EVENT_NOT_EDITABLE' });
      }
    });

    it('başlangıcı geçmiş taslak yeni tarihle düzeltilip yayımlanabilir', async () => {
      const { community, cookie } = await communityWithAdmin();
      const draft = await createEvent(ds(), community.id, {
        status: EventStatus.Draft,
        startsAt: hours(-24),
        endsAt: hours(-22),
      });
      const base = `/api/v1/manage/${community.slug}/events/${draft.id}`;

      // Düzeltilmeden yayımlanamaz.
      const early = await http()
        .post(`${base}/publish`)
        .set('Cookie', cookie)
        .expect(400);
      expect(early.body).toMatchObject({ code: 'INVALID_DATE_RANGE' });

      // Taslağın başka alanı da değişebilir, ama tarih geçmişte kalamaz.
      const stillPast = await http()
        .patch(base)
        .set('Cookie', cookie)
        .send({ title: 'Yeni başlık' })
        .expect(400);
      expect(stillPast.body).toMatchObject({ code: 'INVALID_DATE_RANGE' });

      await http()
        .patch(base)
        .set('Cookie', cookie)
        .send({
          startsAt: hours(24).toISOString(),
          endsAt: hours(26).toISOString(),
        })
        .expect(200);
      const published = await http()
        .post(`${base}/publish`)
        .set('Cookie', cookie)
        .expect(200);
      expect(published.body).toMatchObject({ status: EventStatus.Published });
    });

    it('türü çevrim içine çevrilince eski adres silinir', async () => {
      const { community, cookie } = await communityWithAdmin();
      const event = await createEvent(ds(), community.id);

      const response = await http()
        .patch(`/api/v1/manage/${community.slug}/events/${event.id}`)
        .set('Cookie', cookie)
        .send({
          locationType: EventLocationType.Online,
          onlineUrl: 'https://meet.example.com/yeni',
        })
        .expect(200);

      expect(response.body).toMatchObject({
        locationType: EventLocationType.Online,
        locationText: null,
        onlineUrl: 'https://meet.example.com/yeni',
      });
    });

    it('tarih ya da yer değişince kayıtlılara EVENT_UPDATED; başlık değişince bildirim yok', async () => {
      const { community, cookie } = await communityWithAdmin();
      const event = await createEvent(ds(), community.id);
      const attendee = await verifiedUser();
      const left = await verifiedUser();
      await register(event.id, attendee.id);
      await ds().getRepository(EventRegistration).save({
        eventId: event.id,
        userId: left.id,
        status: RegistrationStatus.Cancelled,
        cancelledAt: new Date(),
      });
      const patch = (body: object) =>
        http()
          .patch(`/api/v1/manage/${community.slug}/events/${event.id}`)
          .set('Cookie', cookie)
          .send(body)
          .expect(200);
      const updates = () =>
        ds()
          .getRepository(Notification)
          .findBy({ type: NotificationType.EventUpdated });

      await patch({ title: 'Başka başlık', description: 'Başka açıklama' });
      // Aynı değeri yeniden göndermek değişiklik sayılmaz.
      await patch({ locationText: event.locationText });
      expect(await updates()).toHaveLength(0);

      await patch({ locationText: 'Yeni salon' });
      await patch({
        startsAt: hours(100).toISOString(),
        endsAt: hours(102).toISOString(),
      });

      const rows = await updates();
      expect(rows).toHaveLength(2);
      expect(rows.every((row) => row.userId === attendee.id)).toBe(true);
      expect(rows.every((row) => row.eventId === event.id)).toBe(true);
    });

    it('taslakta tarih değişikliği bildirim üretmez', async () => {
      const { community, cookie } = await communityWithAdmin();
      const event = await createEvent(ds(), community.id, {
        status: EventStatus.Draft,
      });
      await register(event.id, (await verifiedUser()).id);

      await http()
        .patch(`/api/v1/manage/${community.slug}/events/${event.id}`)
        .set('Cookie', cookie)
        .send({ locationText: 'Yeni salon' })
        .expect(200);

      expect(await ds().getRepository(Notification).count()).toBe(0);
    });
  });

  describe('yönetim: yayımlama ve iptal', () => {
    it('taslağı yayımlar; ikinci istek değişiklik yapmaz', async () => {
      const { community, cookie } = await communityWithAdmin();
      const event = await createEvent(ds(), community.id, {
        status: EventStatus.Draft,
      });
      const publish = () =>
        http()
          .post(`/api/v1/manage/${community.slug}/events/${event.id}/publish`)
          .set('Cookie', cookie)
          .expect(200);

      expect((await publish()).body).toMatchObject({
        status: EventStatus.Published,
      });
      expect((await publish()).body).toMatchObject({
        status: EventStatus.Published,
      });
    });

    it('son kayıt tarihi geçmiş etkinlik yayımlanamaz: 400 INVALID_DATE_RANGE', async () => {
      const { community, cookie } = await communityWithAdmin();
      const draft = await createEvent(ds(), community.id, {
        status: EventStatus.Draft,
        registrationDeadline: hours(-1),
      });

      const publish = await http()
        .post(`/api/v1/manage/${community.slug}/events/${draft.id}/publish`)
        .set('Cookie', cookie)
        .expect(400);
      expect(publish.body).toMatchObject({ code: 'INVALID_DATE_RANGE' });

      const create = await http()
        .post(`/api/v1/manage/${community.slug}/events`)
        .set('Cookie', cookie)
        .send({
          ...validBody(),
          status: EventStatus.Published,
          registrationDeadline: hours(-1).toISOString(),
        })
        .expect(400);
      expect(create.body).toMatchObject({ code: 'INVALID_DATE_RANGE' });

      // Taslak olarak kaydedilebilir; yönetici sonra düzeltir.
      await http()
        .post(`/api/v1/manage/${community.slug}/events`)
        .set('Cookie', cookie)
        .send({ ...validBody(), registrationDeadline: hours(-1).toISOString() })
        .expect(201);
    });

    it('iptal: etkinlik silinmez, cancelled_at dolar, kayıtlılara bildirim yazılır (12.2 #12)', async () => {
      const { community, cookie } = await communityWithAdmin();
      const event = await createEvent(ds(), community.id);
      const attendees = [await verifiedUser(), await verifiedUser()];
      for (const user of attendees) await register(event.id, user.id);
      const cancel = () =>
        http()
          .post(`/api/v1/manage/${community.slug}/events/${event.id}/cancel`)
          .set('Cookie', cookie)
          .send({ reason: 'Salon kapandı.' })
          .expect(200);

      const response = await cancel();
      // İkinci istek bildirim tekrarlamaz.
      await cancel();

      expect(response.body).toMatchObject({
        status: EventStatus.Cancelled,
        cancelReason: 'Salon kapandı.',
        registeredCount: 2,
      });
      const saved = await ds()
        .getRepository(Event)
        .findOneByOrFail({ id: event.id });
      expect(saved.cancelledAt).toBeInstanceOf(Date);
      const rows = await ds()
        .getRepository(Notification)
        .findBy({ type: NotificationType.EventCancelled });
      expect(rows.map((row) => row.userId).sort()).toEqual(
        attendees.map((user) => user.id).sort(),
      );
      // Kayıtlara dokunulmaz.
      expect(
        await ds().getRepository(EventRegistration).countBy({
          eventId: event.id,
          status: RegistrationStatus.Registered,
        }),
      ).toBe(2);
    });

    it('taslak ve başlamış etkinlik iptal edilemez: 409', async () => {
      const { community, cookie } = await communityWithAdmin();
      const draft = await createEvent(ds(), community.id, {
        status: EventStatus.Draft,
      });
      const started = await createEvent(ds(), community.id, {
        startsAt: hours(-1),
        endsAt: hours(1),
      });

      for (const event of [draft, started]) {
        const response = await http()
          .post(`/api/v1/manage/${community.slug}/events/${event.id}/cancel`)
          .set('Cookie', cookie)
          .expect(409);
        expect(response.body).toMatchObject({ code: 'EVENT_NOT_EDITABLE' });
      }
    });

    it('veritabanı, iptal zamanı boş iptal kaydını reddeder', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id);

      await expectDbError(
        ds().query(`UPDATE events SET status = 'CANCELLED' WHERE id = $1`, [
          event.id,
        ]),
        PgErrorCode.CheckViolation,
        'CHK_events_cancelled_at',
      );
    });
  });

  describe('herkese açık: keşif ve ajanda', () => {
    it('keşif yalnızca yaklaşan, yayımlanmış ve aktif topluluğun etkinliklerini döner', async () => {
      const community = await createCommunity(ds(), { name: 'Kodlama' });
      const passive = await createCommunity(ds(), { isActive: false });
      const soon = await createEvent(ds(), community.id, {
        startsAt: hours(5),
        endsAt: hours(6),
      });
      const later = await createEvent(ds(), community.id, {
        startsAt: hours(50),
        endsAt: hours(51),
      });
      await createEvent(ds(), community.id, { status: EventStatus.Draft });
      await createEvent(ds(), community.id, { status: EventStatus.Cancelled });
      await createEvent(ds(), community.id, {
        startsAt: hours(-5),
        endsAt: hours(-4),
      });
      await createEvent(ds(), passive.id);

      const response = await http().get('/api/v1/events').expect(200);
      const body = response.body as Paginated<EventListItemResponse>;

      expect(body.meta).toEqual({ page: 1, limit: 20, total: 2 });
      expect(body.items.map((item) => item.slug)).toEqual([
        soon.slug,
        later.slug,
      ]);
      expect(body.items[0]).toEqual({
        slug: soon.slug,
        title: soon.title,
        startsAt: soon.startsAt.toISOString(),
        endsAt: soon.endsAt.toISOString(),
        locationType: EventLocationType.InPerson,
        locationText: 'Test salonu',
        registrationRule: EventRegistrationRule.Open,
        registrationDeadline: null,
        status: EventStatus.Published,
        remainingSpots: null,
        community: {
          name: 'Kodlama',
          slug: community.slug,
          brandColor: community.brandColor,
        },
        viewer: null,
      });
    });

    it('son kayıt tarihi keşifte, ajandada ve topluluğun listesinde döner; yoksa null (KAN-49)', async () => {
      const community = await createCommunity(ds());
      const registrationDeadline = hours(-1);
      const closed = await createEvent(ds(), community.id, {
        startsAt: hours(2),
        endsAt: hours(3),
        registrationDeadline,
      });
      const open = await createEvent(ds(), community.id, {
        startsAt: hours(4),
        endsAt: hours(5),
      });

      const agenda = new URLSearchParams({
        from: hours(0).toISOString(),
        to: hours(24).toISOString(),
      });
      for (const path of [
        '/events',
        `/events?${agenda}`,
        `/communities/${community.slug}/events`,
      ]) {
        const response = await http().get(`/api/v1${path}`).expect(200);
        const { items } = response.body as Paginated<EventListItemResponse>;
        expect(
          items.map((item) => [item.slug, item.registrationDeadline]),
        ).toEqual([
          [closed.slug, registrationDeadline.toISOString()],
          [open.slug, null],
        ]);
      }
    });

    it('arama başlıkta Türkçe karakter fark etmeden; şehir topluluğun şehrine bakar', async () => {
      const izmir = await createCommunity(ds(), { city: 'İzmir' });
      const ankara = await createCommunity(ds(), { city: 'Ankara' });
      const hit = await createEvent(ds(), izmir.id, {
        title: 'Doğa Yürüyüşü',
        searchText: 'doga yuruyusu',
      });
      await createEvent(ds(), ankara.id, {
        title: 'Doğa Yürüyüşü',
        searchText: 'doga yuruyusu',
      });
      await createEvent(ds(), izmir.id, { title: 'Kod Gecesi' });

      const response = await http()
        .get('/api/v1/events')
        .query({ q: 'YÜRÜYÜŞ', city: 'İzmir' })
        .expect(200);

      const body = response.body as Paginated<EventListItemResponse>;
      expect(body.items.map((item) => item.slug)).toEqual([hit.slug]);
    });

    it('arama ISPARTA/ısparta/isparta ve İstanbul/ISTANBUL/istanbul için aynı sonucu verir (12.2 #30)', async () => {
      const community = await createCommunity(ds(), { city: 'Van' });
      const isparta = await createEvent(ds(), community.id, {
        title: 'Isparta Gül Hasadı',
      });
      const istanbul = await createEvent(ds(), community.id, {
        title: 'İstanbul Boğaz Turu',
      });
      await createEvent(ds(), community.id, { title: 'Kod Gecesi' });

      const search = async (q: string) => {
        const response = await http()
          .get('/api/v1/events')
          .query({ q })
          .expect(200);
        const body = response.body as Paginated<EventListItemResponse>;
        return body.items.map((item) => item.slug);
      };

      for (const q of ['ISPARTA', 'ısparta', 'isparta']) {
        expect(await search(q)).toEqual([isparta.slug]);
      }
      for (const q of ['İstanbul', 'ISTANBUL', 'istanbul']) {
        expect(await search(q)).toEqual([istanbul.slug]);
      }
    });

    it('ajanda: taslak dışındakiler döner; tam to anında başlayan dönmez (12.2 #28)', async () => {
      const community = await createCommunity(ds());
      const from = new Date(Date.now() - 10 * 24 * HOUR);
      const to = new Date(Date.now() + 10 * 24 * HOUR);
      const past = await createEvent(ds(), community.id, {
        startsAt: from,
        endsAt: new Date(from.getTime() + HOUR),
      });
      const cancelled = await createEvent(ds(), community.id, {
        status: EventStatus.Cancelled,
        startsAt: hours(24),
        endsAt: hours(25),
      });
      const published = await createEvent(ds(), community.id, {
        startsAt: hours(48),
        endsAt: hours(49),
      });
      await createEvent(ds(), community.id, {
        status: EventStatus.Draft,
        startsAt: hours(30),
        endsAt: hours(31),
      });
      await createEvent(ds(), community.id, {
        startsAt: to,
        endsAt: new Date(to.getTime() + HOUR),
      });

      const response = await http()
        .get('/api/v1/events')
        .query({ from: from.toISOString(), to: to.toISOString(), limit: 100 })
        .expect(200);
      const body = response.body as Paginated<EventListItemResponse>;

      expect(body.items.map((item) => [item.slug, item.status])).toEqual([
        [past.slug, EventStatus.Published],
        [cancelled.slug, EventStatus.Cancelled],
        [published.slug, EventStatus.Published],
      ]);
    });

    it.each([
      ['yalnızca from', { from: '2026-12-01T00:00:00Z' }],
      ['yalnızca to', { to: '2026-12-01T00:00:00Z' }],
      [
        '31 günden uzun',
        { from: '2026-12-01T00:00:00Z', to: '2027-01-01T00:00:01Z' },
      ],
      [
        'to from’dan önce',
        { from: '2026-12-10T00:00:00Z', to: '2026-12-01T00:00:00Z' },
      ],
    ])('%s: 400 INVALID_DATE_RANGE (12.2 #29)', async (_case, query) => {
      const response = await http()
        .get('/api/v1/events')
        .query(query)
        .expect(400);
      expect(response.body).toMatchObject({ code: 'INVALID_DATE_RANGE' });
    });

    it('limit keşifte 50, ajandada 100 ile sınırlı', async () => {
      await http().get('/api/v1/events').query({ limit: 51 }).expect(400);
      await http()
        .get('/api/v1/events')
        .query({
          from: '2026-12-01T00:00:00Z',
          to: '2026-12-31T00:00:00Z',
          limit: 100,
        })
        .expect(200);
      await http()
        .get('/api/v1/events')
        .query({
          from: '2026-12-01T00:00:00Z',
          to: '2026-12-31T00:00:00Z',
          limit: 101,
        })
        .expect(400);
    });

    it('oturum varsa her öğede üyelik ve kayıt durumu', async () => {
      const community = await createCommunity(ds());
      const user = await verifiedUser();
      await createMembership(ds(), community.id, user.id);
      const registered = await createEvent(ds(), community.id, {
        startsAt: hours(5),
        endsAt: hours(6),
      });
      await createEvent(ds(), community.id, {
        startsAt: hours(7),
        endsAt: hours(8),
      });
      await register(registered.id, user.id);

      const response = await http()
        .get('/api/v1/events')
        .set('Cookie', await sessionCookie(testApp.app, user))
        .expect(200);
      const body = response.body as Paginated<EventListItemResponse>;

      expect(body.items.map((item) => item.viewer)).toEqual([
        { membershipStatus: 'APPROVED', registrationStatus: 'REGISTERED' },
        { membershipStatus: 'APPROVED', registrationStatus: 'NONE' },
      ]);
    });
  });

  describe('herkese açık: topluluğun etkinlikleri', () => {
    it('yaklaşan ve geçmiş ayrı; iptal edilenler dahil, taslak yok', async () => {
      const community = await createCommunity(ds());
      const upcoming = await createEvent(ds(), community.id, {
        startsAt: hours(5),
        endsAt: hours(6),
      });
      const cancelled = await createEvent(ds(), community.id, {
        status: EventStatus.Cancelled,
        startsAt: hours(10),
        endsAt: hours(11),
      });
      await createEvent(ds(), community.id, { status: EventStatus.Draft });
      const old = await createEvent(ds(), community.id, {
        startsAt: hours(-100),
        endsAt: hours(-99),
      });
      const older = await createEvent(ds(), community.id, {
        startsAt: hours(-200),
        endsAt: hours(-199),
      });
      const list = async (when?: string) =>
        (
          (
            await http()
              .get(`/api/v1/communities/${community.slug}/events`)
              .query(when ? { when } : {})
              .expect(200)
          ).body as Paginated<EventListItemResponse>
        ).items.map((item) => item.slug);

      expect(await list()).toEqual([upcoming.slug, cancelled.slug]);
      expect(await list('past')).toEqual([old.slug, older.slug]);
    });

    it('pasif ya da olmayan topluluk 404', async () => {
      const passive = await createCommunity(ds(), { isActive: false });
      await http()
        .get(`/api/v1/communities/${passive.slug}/events`)
        .expect(404);
      await http().get('/api/v1/communities/yok-boyle/events').expect(404);
    });
  });

  describe('herkese açık: etkinlik sayfası', () => {
    it('kalan yer döner; kontenjan ve kayıtlı sayısı dönmez (karar, 13 Aralık 2026)', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id, { capacity: 3 });
      await register(event.id, (await verifiedUser()).id);

      const response = await http()
        .get(`/api/v1/events/${event.slug}`)
        .expect(200);
      const body = response.body as EventResponse;

      expect(body.remainingSpots).toBe(2);
      expect(body).not.toHaveProperty('capacity');
      expect(body).not.toHaveProperty('registeredCount');
      expect(body).not.toHaveProperty('id');
      expect(body.viewer).toEqual({
        registrationStatus: 'NONE',
        canRegister: false,
        blockedReason: 'LOGIN_REQUIRED',
      });
    });

    it('taslak, pasif topluluğun etkinliği ve olmayan slug 404', async () => {
      const community = await createCommunity(ds());
      const passive = await createCommunity(ds(), { isActive: false });
      const draft = await createEvent(ds(), community.id, {
        status: EventStatus.Draft,
      });
      const hidden = await createEvent(ds(), passive.id);

      await http().get(`/api/v1/events/${draft.slug}`).expect(404);
      await http().get(`/api/v1/events/${hidden.slug}`).expect(404);
      await http().get('/api/v1/events/yok-boyle').expect(404);
      await http().get('/api/v1/events/B%C3%BCy%C3%BCk').expect(404);
    });

    it('iptal edilen etkinlik sayfası gerekçeyle döner; kayıt kapalı', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id, {
        status: EventStatus.Cancelled,
        cancelReason: 'Hava muhalefeti',
      });
      const user = await verifiedUser();

      const response = await http()
        .get(`/api/v1/events/${event.slug}`)
        .set('Cookie', await sessionCookie(testApp.app, user))
        .expect(200);

      expect(response.body).toMatchObject({
        status: EventStatus.Cancelled,
        cancelReason: 'Hava muhalefeti',
        viewer: { canRegister: false, blockedReason: 'EVENT_CANCELLED' },
      });
    });

    it('kayıt düğmesi: doğrulanmamış e-posta, dolu etkinlik, kayıtlı kişi, açık kayıt', async () => {
      const community = await createCommunity(ds());
      const full = await createEvent(ds(), community.id, { capacity: 1 });
      const open = await createEvent(ds(), community.id);
      const attendee = await verifiedUser();
      const other = await verifiedUser();
      const unverified = await createUser(ds());
      await register(full.id, attendee.id);
      const viewerOf = async (slug: string, user: User) =>
        (
          (
            await http()
              .get(`/api/v1/events/${slug}`)
              .set('Cookie', await sessionCookie(testApp.app, user))
              .expect(200)
          ).body as EventResponse
        ).viewer;

      expect(await viewerOf(open.slug, unverified)).toMatchObject({
        blockedReason: 'EMAIL_NOT_VERIFIED',
      });
      expect(await viewerOf(full.slug, other)).toMatchObject({
        blockedReason: 'EVENT_FULL',
      });
      expect(await viewerOf(full.slug, attendee)).toEqual({
        registrationStatus: 'REGISTERED',
        canRegister: false,
        blockedReason: 'ALREADY_REGISTERED',
      });
      expect(await viewerOf(open.slug, other)).toEqual({
        registrationStatus: 'NONE',
        canRegister: true,
        blockedReason: null,
      });
    });

    it('çevrim içi bağlantı yalnızca kayıtlıya ve yöneticiye döner', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id, {
        locationType: EventLocationType.Online,
        locationText: null,
        onlineUrl: 'https://meet.example.com/gizli',
      });
      const attendee = await verifiedUser();
      const member = await verifiedUser();
      const admin = await verifiedUser();
      await register(event.id, attendee.id);
      await createMembership(ds(), community.id, member.id);
      await createAdmin(ds(), community.id, admin.id);
      const urlFor = async (user: User | null) => {
        const req = http().get(`/api/v1/events/${event.slug}`);
        if (user) req.set('Cookie', await sessionCookie(testApp.app, user));
        return ((await req.expect(200)).body as EventResponse).onlineUrl;
      };

      expect(await urlFor(null)).toBeNull();
      expect(await urlFor(member)).toBeNull();
      expect(await urlFor(attendee)).toBe('https://meet.example.com/gizli');
      expect(await urlFor(admin)).toBe('https://meet.example.com/gizli');
    });

    it('MEMBERS_ONLY etkinliğin yeri ziyaretçiye ve üye olmayana dönmez; üye görür (12.2 #40)', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id, {
        registrationRule: EventRegistrationRule.MembersOnly,
        locationText: 'Gizli Adres 12',
      });
      const member = await verifiedUser();
      const pending = await verifiedUser();
      await createMembership(ds(), community.id, member.id);
      await createMembership(ds(), community.id, pending.id, {
        status: MembershipStatus.Pending,
      });
      const views = async (user: User | null) => {
        const cookie = user ? await sessionCookie(testApp.app, user) : null;
        const get = (path: string) => {
          const req = http().get(path);
          if (cookie) req.set('Cookie', cookie);
          return req.expect(200);
        };
        const single = (await get(`/api/v1/events/${event.slug}`))
          .body as EventResponse;
        const discover = (await get('/api/v1/events'))
          .body as Paginated<EventListItemResponse>;
        const communityList = (
          await get(`/api/v1/communities/${community.slug}/events`)
        ).body as Paginated<EventListItemResponse>;
        return [
          single.locationText,
          discover.items[0].locationText,
          communityList.items[0].locationText,
        ];
      };

      expect(await views(null)).toEqual([null, null, null]);
      expect(await views(pending)).toEqual([null, null, null]);
      expect(await views(member)).toEqual([
        'Gizli Adres 12',
        'Gizli Adres 12',
        'Gizli Adres 12',
      ]);

      const ics = await http()
        .get(`/api/v1/events/${event.slug}/calendar.ics`)
        .set('Cookie', await sessionCookie(testApp.app, member))
        .expect(200);
      expect(ics.text).not.toContain('LOCATION');
      expect(ics.text).not.toContain('Gizli Adres');
    });

    it('etkinlik sonradan MEMBERS_ONLY yapılırsa üye olmayan kayıtlı kişi yeri görmeye devam eder', async () => {
      const { community, cookie: adminCookie } = await communityWithAdmin();
      const event = await createEvent(ds(), community.id, {
        locationText: 'Kültür Merkezi',
      });
      const attendee = await verifiedUser();
      const stranger = await verifiedUser();
      await register(event.id, attendee.id);

      await http()
        .patch(`/api/v1/manage/${community.slug}/events/${event.id}`)
        .set('Cookie', adminCookie)
        .send({ registrationRule: EventRegistrationRule.MembersOnly })
        .expect(200);

      const locations = async (user: User) => {
        const cookie = await sessionCookie(testApp.app, user);
        const get = async (path: string) =>
          (await http().get(path).set('Cookie', cookie).expect(200)).body as
            EventResponse | Paginated<EventListItemResponse>;
        const single = (await get(
          `/api/v1/events/${event.slug}`,
        )) as EventResponse;
        const discover = (await get(
          '/api/v1/events',
        )) as Paginated<EventListItemResponse>;
        const communityList = (await get(
          `/api/v1/communities/${community.slug}/events`,
        )) as Paginated<EventListItemResponse>;
        return [
          single.locationText,
          discover.items[0].locationText,
          communityList.items[0].locationText,
        ];
      };

      expect(await locations(attendee)).toEqual([
        'Kültür Merkezi',
        'Kültür Merkezi',
        'Kültür Merkezi',
      ]);
      expect(await locations(stranger)).toEqual([null, null, null]);

      // Dosya kişiye göre değişmez: kayıtlı kişi için de yer yazılmaz.
      const ics = await http()
        .get(`/api/v1/events/${event.slug}/calendar.ics`)
        .set('Cookie', await sessionCookie(testApp.app, attendee))
        .expect(200);
      expect(ics.text).not.toContain('Kültür Merkezi');
    });
  });

  describe('takvim dosyası (.ics)', () => {
    it('çevrim içi etkinlik: geçerli dosya, bağlantı içinde yok (12.2 #17)', async () => {
      const community = await createCommunity(ds());
      const event = await createEvent(ds(), community.id, {
        title: 'Uzaktan Atölye, 1. gün',
        locationType: EventLocationType.Online,
        locationText: null,
        onlineUrl: 'https://meet.example.com/gizli-oda',
      });

      const response = await http()
        .get(`/api/v1/events/${event.slug}/calendar.ics`)
        .expect(200);

      expect(response.headers['content-type']).toBe(
        'text/calendar; charset=utf-8',
      );
      expect(response.headers['content-disposition']).toBe(
        `attachment; filename="${event.slug}.ics"`,
      );
      const text = response.text;
      expect(text.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
      expect(text).toContain(`UID:${event.id}@toplulukca\r\n`);
      expect(text).toContain('SUMMARY:Uzaktan Atölye\\, 1. gün\r\n');
      expect(text).toContain('STATUS:CONFIRMED\r\n');
      expect(text).toContain(`URL:http://localhost:3001/e/${event.slug}\r\n`);
      expect(text.replace(/\r\n /g, '')).toContain(
        `LOCATION:Çevrim içi – http://localhost:3001/e/${event.slug}`,
      );
      expect(text).not.toContain('gizli-oda');
    });

    it('tarih değişince SEQUENCE artar, UID aynı kalır', async () => {
      const { community, cookie } = await communityWithAdmin();
      const event = await createEvent(ds(), community.id);
      const sequenceOf = async () => {
        const text = (
          await http()
            .get(`/api/v1/events/${event.slug}/calendar.ics`)
            .expect(200)
        ).text;
        expect(text).toContain(`UID:${event.id}@toplulukca\r\n`);
        return Number(/\r\nSEQUENCE:(\d+)\r\n/.exec(text)?.[1]);
      };

      // SEQUENCE saniye çözünürlüğünde: aynı saniyedeki iki yazımı ayırmak için geri al.
      await ds().query(
        `UPDATE events SET updated_at = updated_at - interval '5 seconds' WHERE id = $1`,
        [event.id],
      );
      const older = await sequenceOf();
      await http()
        .patch(`/api/v1/manage/${community.slug}/events/${event.id}`)
        .set('Cookie', cookie)
        .send({
          startsAt: hours(30).toISOString(),
          endsAt: hours(32).toISOString(),
        })
        .expect(200);
      const after = await sequenceOf();

      expect(after).toBeGreaterThan(older);
    });

    it('iptal edilen etkinlikte STATUS:CANCELLED; taslakta 404 (12.2 #18)', async () => {
      const community = await createCommunity(ds());
      const cancelled = await createEvent(ds(), community.id, {
        status: EventStatus.Cancelled,
      });
      const draft = await createEvent(ds(), community.id, {
        status: EventStatus.Draft,
      });

      const response = await http()
        .get(`/api/v1/events/${cancelled.slug}/calendar.ics`)
        .expect(200);
      expect(response.text).toContain('STATUS:CANCELLED\r\n');
      await http().get(`/api/v1/events/${draft.slug}/calendar.ics`).expect(404);
    });
  });
});
