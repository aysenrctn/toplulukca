import { randomUUID } from 'node:crypto';
import { isUUID } from 'class-validator';
import request from 'supertest';
import type { Paginated } from '../src/common/utils/paginate.js';
import type {
  NotificationResponse,
  UnreadCountResponse,
} from '../src/modules/notifications/dto/notification-responses.dto.js';
import { MembershipRole } from '../src/modules/memberships/entities/membership.entity.js';
import {
  Notification,
  NotificationEmailStatus,
  NotificationType,
} from '../src/modules/notifications/entities/notification.entity.js';
import {
  MAX_EMAIL_ATTEMPTS,
  NotificationEmailWorker,
} from '../src/modules/notifications/notification-email.worker.js';
import { NotificationsService } from '../src/modules/notifications/notifications.service.js';
import {
  EventRegistration,
  RegistrationStatus,
} from '../src/modules/registrations/entities/event-registration.entity.js';
import { User } from '../src/modules/users/entities/user.entity.js';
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

describe('Bildirimler (US-10)', () => {
  let testApp: TestApp;
  let notifications: NotificationsService;
  let worker: NotificationEmailWorker;
  const http = () => request(testApp.app.getHttpServer());

  /** E-postası doğrulanmış, bildirimleri açık kullanıcı (varsayılan). */
  const createVerifiedUser = (overrides: Partial<User> = {}) =>
    createUser(testApp.dataSource, {
      emailVerifiedAt: new Date(),
      ...overrides,
    });

  const rowsFor = (userId: string) =>
    testApp.dataSource
      .getRepository(Notification)
      .find({ where: { userId }, order: { createdAt: 'ASC' } });

  const decide = (userId: string, communityId: string, approved = true) =>
    testApp.dataSource.transaction((tx) =>
      notifications.notifyMembershipDecision(tx, {
        userId,
        communityId,
        approved,
      }),
    );

  const register = (
    eventId: string,
    userId: string,
    status = RegistrationStatus.Registered,
  ) =>
    testApp.dataSource
      .getRepository(EventRegistration)
      .save({ eventId, userId, status });

  beforeAll(async () => {
    testApp = await createTestApp();
    notifications = testApp.app.get(NotificationsService);
    worker = testApp.app.get(NotificationEmailWorker);
  });

  beforeEach(async () => {
    await truncateAllTables(testApp.dataSource);
    testApp.mail.reset();
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  describe('oturum şartı', () => {
    it.each([
      ['get', '/api/v1/me/notifications'],
      ['get', '/api/v1/me/notifications/unread-count'],
      ['post', '/api/v1/me/notifications/read-all'],
      ['post', `/api/v1/me/notifications/${randomUUID()}/read`],
    ] as const)('%s %s giriş yapmadan 401 döner', async (method, path) => {
      const response = await http()[method](path).expect(401);
      expect(response.body).toMatchObject({ code: 'UNAUTHENTICATED' });
    });
  });

  describe('bildirim oluşturma', () => {
    it('başvuru kararı başvurana bir bildirim yazar; e-posta beklemeye alınır', async () => {
      const community = await createCommunity(testApp.dataSource);
      const applicant = await createVerifiedUser();

      await decide(applicant.id, community.id, true);
      await decide(applicant.id, community.id, false);

      const rows = await rowsFor(applicant.id);
      expect(rows.map((row) => row.type)).toEqual([
        NotificationType.MembershipApproved,
        NotificationType.MembershipRejected,
      ]);
      expect(
        rows.every(
          (row) => row.emailStatus === NotificationEmailStatus.Pending,
        ),
      ).toBe(true);
      expect(
        rows.every(
          (row) => row.communityId === community.id && row.eventId === null,
        ),
      ).toBe(true);
      // E-posta isteğin içinde gönderilmez (plan 7.9).
      expect(testApp.mail.sent).toHaveLength(0);
    });

    it('e-posta bildirimi kapalı ya da adresi doğrulanmamış kullanıcıda e-posta SKIPPED olur (12.2 #14)', async () => {
      const community = await createCommunity(testApp.dataSource);
      const optedOut = await createVerifiedUser({
        emailNotificationsEnabled: false,
      });
      const unverified = await createUser(testApp.dataSource);

      await decide(optedOut.id, community.id);
      await decide(unverified.id, community.id);

      for (const user of [optedOut, unverified]) {
        const [row] = await rowsFor(user.id);
        expect(row.type).toBe(NotificationType.MembershipApproved);
        expect(row.emailStatus).toBe(NotificationEmailStatus.Skipped);
      }
    });

    it('silinmiş hesaba bildirim yazılmaz', async () => {
      const community = await createCommunity(testApp.dataSource);
      const deleted = await createVerifiedUser({ deletedAt: new Date() });

      await decide(deleted.id, community.id);

      expect(await rowsFor(deleted.id)).toHaveLength(0);
    });

    it("bildirim çağıranın transaction'ıyla birlikte geri alınır (ya hep ya hiç)", async () => {
      const community = await createCommunity(testApp.dataSource);
      const applicant = await createVerifiedUser();

      await expect(
        testApp.dataSource.transaction(async (tx) => {
          await notifications.notifyMembershipDecision(tx, {
            userId: applicant.id,
            communityId: community.id,
            approved: true,
          });
          throw new Error('karar yazılamadı');
        }),
      ).rejects.toThrow('karar yazılamadı');

      expect(await rowsFor(applicant.id)).toHaveLength(0);
    });

    it('etkinlik iptalinde aktif kaydı olan herkese bildirim oluşur (12.2 #12)', async () => {
      const community = await createCommunity(testApp.dataSource);
      const event = await createEvent(testApp.dataSource, community.id);
      const first = await createVerifiedUser();
      const second = await createVerifiedUser();
      const cancelledRegistration = await createVerifiedUser();
      const notRegistered = await createVerifiedUser();
      await register(event.id, first.id);
      await register(event.id, second.id);
      await register(
        event.id,
        cancelledRegistration.id,
        RegistrationStatus.Cancelled,
      );

      await testApp.dataSource.transaction((tx) =>
        notifications.notifyEventCancelled(tx, { eventId: event.id }),
      );

      for (const user of [first, second]) {
        const [row] = await rowsFor(user.id);
        expect(row).toMatchObject({
          type: NotificationType.EventCancelled,
          communityId: community.id,
          eventId: event.id,
          emailStatus: NotificationEmailStatus.Pending,
        });
      }
      expect(await rowsFor(cancelledRegistration.id)).toHaveLength(0);
      expect(await rowsFor(notRegistered.id)).toHaveLength(0);
    });

    it('etkinlik güncellemesi de kayıtlılara EVENT_UPDATED yazar', async () => {
      const community = await createCommunity(testApp.dataSource);
      const event = await createEvent(testApp.dataSource, community.id);
      const user = await createVerifiedUser();
      await register(event.id, user.id);

      await testApp.dataSource.transaction((tx) =>
        notifications.notifyEventUpdated(tx, { eventId: event.id }),
      );

      const [row] = await rowsFor(user.id);
      expect(row.type).toBe(NotificationType.EventUpdated);
    });

    it('yönetici izni değişince ilgili kişiye ve bütün yöneticilere bildirim oluşur (12.2 #49)', async () => {
      const community = await createCommunity(testApp.dataSource);
      const otherCommunity = await createCommunity(testApp.dataSource);
      const firstAdmin = await createVerifiedUser();
      const secondAdmin = await createVerifiedUser();
      const newAdmin = await createVerifiedUser();
      const member = await createVerifiedUser();
      const adminElsewhere = await createVerifiedUser();
      await createAdmin(testApp.dataSource, community.id, firstAdmin.id);
      await createAdmin(testApp.dataSource, community.id, secondAdmin.id);
      await createMembership(testApp.dataSource, community.id, newAdmin.id, {
        role: MembershipRole.Admin,
      });
      await createMembership(testApp.dataSource, community.id, member.id);
      await createAdmin(
        testApp.dataSource,
        otherCommunity.id,
        adminElsewhere.id,
      );

      await testApp.dataSource.transaction((tx) =>
        notifications.notifyAdminPermissionsChanged(tx, {
          communityId: community.id,
          userId: newAdmin.id,
        }),
      );

      for (const user of [firstAdmin, secondAdmin, newAdmin]) {
        const rows = await rowsFor(user.id);
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
          type: NotificationType.AdminPermissionsChanged,
          communityId: community.id,
          // E-posta kuralları diğer türlerle aynı (karar, 16 Aralık 2026).
          emailStatus: NotificationEmailStatus.Pending,
        });
      }
      expect(await rowsFor(member.id)).toHaveLength(0);
      expect(await rowsFor(adminElsewhere.id)).toHaveLength(0);
    });

    it('yöneticiliği bırakan kişi de bildirim alır', async () => {
      const community = await createCommunity(testApp.dataSource);
      const remainingAdmin = await createVerifiedUser();
      const formerAdmin = await createVerifiedUser();
      await createAdmin(testApp.dataSource, community.id, remainingAdmin.id);
      await createMembership(testApp.dataSource, community.id, formerAdmin.id);

      await testApp.dataSource.transaction((tx) =>
        notifications.notifyAdminPermissionsChanged(tx, {
          communityId: community.id,
          userId: formerAdmin.id,
        }),
      );

      expect(await rowsFor(formerAdmin.id)).toHaveLength(1);
      expect(await rowsFor(remainingAdmin.id)).toHaveLength(1);
    });
  });

  describe('GET /me/notifications', () => {
    it('kendi bildirimlerini en yeni önce, topluluk ve etkinlik bilgisiyle döner', async () => {
      const community = await createCommunity(testApp.dataSource, {
        name: 'Kodlama Kulübü',
      });
      const event = await createEvent(testApp.dataSource, community.id, {
        title: 'Açık Kaynak Günü',
      });
      const user = await createVerifiedUser();
      const stranger = await createVerifiedUser();
      await register(event.id, user.id);
      await decide(user.id, community.id);
      await testApp.dataSource.transaction((tx) =>
        notifications.notifyEventCancelled(tx, { eventId: event.id }),
      );
      await decide(stranger.id, community.id);

      const response = await http()
        .get('/api/v1/me/notifications')
        .set('Cookie', await sessionCookie(testApp.app, user))
        .expect(200);

      const body = response.body as Paginated<NotificationResponse>;
      expect(body.meta).toEqual({ page: 1, limit: 20, total: 2 });
      expect(
        body.items.every(
          (item) =>
            isUUID(item.id) && !Number.isNaN(Date.parse(item.createdAt)),
        ),
      ).toBe(true);
      expect(
        body.items.map(({ id: _id, createdAt: _createdAt, ...rest }) => rest),
      ).toEqual([
        {
          type: 'EVENT_CANCELLED',
          readAt: null,
          communityName: 'Kodlama Kulübü',
          communitySlug: community.slug,
          eventTitle: 'Açık Kaynak Günü',
          eventSlug: event.slug,
        },
        {
          type: 'MEMBERSHIP_APPROVED',
          readAt: null,
          communityName: 'Kodlama Kulübü',
          communitySlug: community.slug,
          eventTitle: null,
          eventSlug: null,
        },
      ]);
      // Yanıtta e-posta durumu ya da başka kullanıcıya ait bilgi yoktur.
      expect(JSON.stringify(response.body)).not.toContain('emailStatus');
      expect(JSON.stringify(response.body)).not.toContain(stranger.email);
    });

    it('sayfalanır', async () => {
      const community = await createCommunity(testApp.dataSource);
      const user = await createVerifiedUser();
      for (let i = 0; i < 3; i++) await decide(user.id, community.id);

      const response = await http()
        .get('/api/v1/me/notifications?page=2&limit=2')
        .set('Cookie', await sessionCookie(testApp.app, user))
        .expect(200);

      expect(response.body).toMatchObject({
        meta: { page: 2, limit: 2, total: 3 },
      });
      expect(
        (response.body as Paginated<NotificationResponse>).items,
      ).toHaveLength(1);
    });
  });

  describe('okundu işaretleme', () => {
    async function setup() {
      const community = await createCommunity(testApp.dataSource);
      const user = await createVerifiedUser();
      await decide(user.id, community.id);
      await decide(user.id, community.id, false);
      const cookie = await sessionCookie(testApp.app, user);
      const [first, second] = await rowsFor(user.id);
      return { community, user, cookie, first, second };
    }

    const unreadCount = async (cookie: string): Promise<UnreadCountResponse> =>
      (
        await http()
          .get('/api/v1/me/notifications/unread-count')
          .set('Cookie', cookie)
          .expect(200)
      ).body as UnreadCountResponse;

    it('okunmamış sayısı döner, okundu işaretlenince düşer; ikinci kez işaretlemek tarihi değiştirmez', async () => {
      const { cookie, first } = await setup();
      expect(await unreadCount(cookie)).toEqual({ count: 2 });

      await http()
        .post(`/api/v1/me/notifications/${first.id}/read`)
        .set('Cookie', cookie)
        .expect(204);
      expect(await unreadCount(cookie)).toEqual({ count: 1 });

      const repo = testApp.dataSource.getRepository(Notification);
      const { readAt } = await repo.findOneByOrFail({ id: first.id });
      expect(readAt).not.toBeNull();

      await http()
        .post(`/api/v1/me/notifications/${first.id}/read`)
        .set('Cookie', cookie)
        .expect(204);
      expect((await repo.findOneByOrFail({ id: first.id })).readAt).toEqual(
        readAt,
      );
    });

    it('hepsini okundu işaretler', async () => {
      const { cookie } = await setup();

      await http()
        .post('/api/v1/me/notifications/read-all')
        .set('Cookie', cookie)
        .expect(204);

      expect(await unreadCount(cookie)).toEqual({ count: 0 });
    });

    it('başkasının bildirimini okundu işaretlemek 404 döner ve bildirime dokunmaz (12.2 #10)', async () => {
      const { first } = await setup();
      const intruder = await createVerifiedUser();
      const cookie = await sessionCookie(testApp.app, intruder);

      const response = await http()
        .post(`/api/v1/me/notifications/${first.id}/read`)
        .set('Cookie', cookie)
        .expect(404);
      expect(response.body).toMatchObject({ code: 'NOT_FOUND' });

      await http()
        .post('/api/v1/me/notifications/read-all')
        .set('Cookie', cookie)
        .expect(204);
      const row = await testApp.dataSource
        .getRepository(Notification)
        .findOneByOrFail({ id: first.id });
      expect(row.readAt).toBeNull();
    });

    it.each([randomUUID(), 'kimlik-degil', "1' OR '1'='1"])(
      'olmayan ya da biçimsiz kimlik (%s) 404 döner',
      async (id) => {
        const { cookie } = await setup();
        const response = await http()
          .post(`/api/v1/me/notifications/${encodeURIComponent(id)}/read`)
          .set('Cookie', cookie)
          .expect(404);
        expect(response.body).toMatchObject({ code: 'NOT_FOUND' });
      },
    );
  });

  describe('e-posta işi', () => {
    it('başvuru onaylanınca iş başvurana bir e-posta gönderir ve satır SENT olur (12.2 #13)', async () => {
      const community = await createCommunity(testApp.dataSource, {
        name: 'Kodlama Kulübü',
      });
      const applicant = await createVerifiedUser({ fullName: 'Ayşe Yılmaz' });
      await decide(applicant.id, community.id);

      expect(await worker.processPendingEmails()).toEqual({
        sent: 1,
        skipped: 0,
        failed: 0,
      });

      const [mail] = testApp.mail.sentTo(
        applicant.email,
        'membership-approved',
      );
      expect(mail).toMatchObject({
        subject: 'Kodlama Kulübü: başvurun kabul edildi',
        data: {
          fullName: 'Ayşe Yılmaz',
          communityName: 'Kodlama Kulübü',
          link: `http://localhost:3001/k/${community.slug}`,
        },
      });
      const [row] = await rowsFor(applicant.id);
      expect(row.emailStatus).toBe(NotificationEmailStatus.Sent);
      expect(row.emailAttempts).toBe(1);
    });

    it('etkinlik iptali e-postası etkinlik sayfasına bağlanır', async () => {
      const community = await createCommunity(testApp.dataSource);
      const event = await createEvent(testApp.dataSource, community.id, {
        title: 'Doğa Yürüyüşü',
      });
      const user = await createVerifiedUser();
      await register(event.id, user.id);
      await testApp.dataSource.transaction((tx) =>
        notifications.notifyEventCancelled(tx, { eventId: event.id }),
      );

      await worker.processPendingEmails();

      const [mail] = testApp.mail.sentTo(user.email, 'event-cancelled');
      expect(mail.subject).toBe('Etkinlik iptal edildi: Doğa Yürüyüşü');
      expect(mail.data.link).toBe(`http://localhost:3001/e/${event.slug}`);
    });

    it('SKIPPED satırlara e-posta gitmez', async () => {
      const community = await createCommunity(testApp.dataSource);
      const optedOut = await createVerifiedUser({
        emailNotificationsEnabled: false,
      });
      const unverifiedAdmin = await createUser(testApp.dataSource);
      await createAdmin(testApp.dataSource, community.id, unverifiedAdmin.id);
      await decide(optedOut.id, community.id);
      await testApp.dataSource.transaction((tx) =>
        notifications.notifyAdminPermissionsChanged(tx, {
          communityId: community.id,
          userId: unverifiedAdmin.id,
        }),
      );

      expect(await worker.processPendingEmails()).toEqual({
        sent: 0,
        skipped: 0,
        failed: 0,
      });
      expect(testApp.mail.sent).toHaveLength(0);
    });

    it('yönetici izni değişince yöneticilere e-posta gider; hangi iznin değiştiği yazmaz', async () => {
      const community = await createCommunity(testApp.dataSource, {
        name: 'Kodlama Kulübü',
      });
      const admin = await createVerifiedUser();
      const newAdmin = await createVerifiedUser();
      await createAdmin(testApp.dataSource, community.id, admin.id);
      await createAdmin(testApp.dataSource, community.id, newAdmin.id);
      await testApp.dataSource.transaction((tx) =>
        notifications.notifyAdminPermissionsChanged(tx, {
          communityId: community.id,
          userId: newAdmin.id,
        }),
      );

      expect(await worker.processPendingEmails()).toEqual({
        sent: 2,
        skipped: 0,
        failed: 0,
      });
      for (const user of [admin, newAdmin]) {
        const [mail] = testApp.mail.sentTo(
          user.email,
          'admin-permissions-changed',
        );
        expect(mail).toMatchObject({
          subject: 'Kodlama Kulübü: yönetici yetkilerinde değişiklik',
          data: {
            communityName: 'Kodlama Kulübü',
            link: `http://localhost:3001/k/${community.slug}`,
          },
        });
        expect(Object.keys(mail.data).sort()).toEqual([
          'communityName',
          'fullName',
          'link',
        ]);
      }
    });

    it('bir e-posta gönderilirken sıradaki başka bir bildirim beklemeden okundu işaretlenir', async () => {
      const community = await createCommunity(testApp.dataSource);
      const first = await createVerifiedUser();
      const second = await createVerifiedUser();
      await decide(first.id, community.id);
      await decide(second.id, community.id);
      const [secondRow] = await rowsFor(second.id);
      const secondCookie = await sessionCookie(testApp.app, second);

      // İlk gönderim, testin izni gelene kadar sürer (yavaş posta sunucusu).
      const originalSend = testApp.mail.send.bind(testApp.mail);
      let releaseFirst!: () => void;
      let firstStarted!: () => void;
      const started = new Promise<void>((resolve) => (firstStarted = resolve));
      const gate = new Promise<void>((resolve) => (releaseFirst = resolve));
      testApp.mail.send = async (options) => {
        firstStarted();
        await gate;
        return originalSend(options);
      };

      try {
        const run = worker.processPendingEmails();
        await started;

        const tooSlow = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('istek kilitte bekledi')), 3000),
        );
        await Promise.race([
          http()
            .post(`/api/v1/me/notifications/${secondRow.id}/read`)
            .set('Cookie', secondCookie)
            .expect(204),
          tooSlow,
        ]);
        await Promise.race([
          http()
            .post('/api/v1/me/notifications/read-all')
            .set('Cookie', secondCookie)
            .expect(204),
          tooSlow,
        ]);

        releaseFirst();
        await run;
      } finally {
        releaseFirst();
        testApp.mail.send = originalSend;
      }

      expect(testApp.mail.sent).toHaveLength(2);
      const row = await testApp.dataSource
        .getRepository(Notification)
        .findOneByOrFail({ id: secondRow.id });
      expect(row.readAt).not.toBeNull();
    });

    it('iş iki kez üst üste ya da aynı anda çalışsa da aynı bildirim için tek e-posta gider (12.2 #16)', async () => {
      const community = await createCommunity(testApp.dataSource);
      const users = await Promise.all(
        Array.from({ length: 5 }, () => createVerifiedUser()),
      );
      for (const user of users) await decide(user.id, community.id);

      const [first, second] = await Promise.all([
        worker.processPendingEmails(),
        worker.processPendingEmails(),
      ]);
      const third = await worker.processPendingEmails();

      expect(first.sent + second.sent + third.sent).toBe(5);
      expect(testApp.mail.sent).toHaveLength(5);
      for (const user of users) {
        expect(testApp.mail.sentTo(user.email)).toHaveLength(1);
      }
    });

    it('kalabalık etkinlik iptalinde herkese birer e-posta gider', async () => {
      const community = await createCommunity(testApp.dataSource);
      const event = await createEvent(testApp.dataSource, community.id);
      const count = 25;
      const users = await Promise.all(
        Array.from({ length: count }, () => createVerifiedUser()),
      );
      for (const user of users) await register(event.id, user.id);
      await testApp.dataSource.transaction((tx) =>
        notifications.notifyEventCancelled(tx, { eventId: event.id }),
      );

      expect(await worker.processPendingEmails()).toEqual({
        sent: count,
        skipped: 0,
        failed: 0,
      });
      expect(testApp.mail.sent).toHaveLength(count);
    });

    it('posta sunucusu kapalıyken karar yine yazılır; e-posta sonra yeniden denenir, 3 denemeden sonra FAILED olur (12.2 #15)', async () => {
      const community = await createCommunity(testApp.dataSource);
      const applicant = await createVerifiedUser();
      testApp.mail.failing = true;
      await decide(applicant.id, community.id);

      // Aynı çalışmada aynı satır bir kez denenir.
      expect(await worker.processPendingEmails()).toEqual({
        sent: 0,
        skipped: 0,
        failed: 1,
      });
      let [row] = await rowsFor(applicant.id);
      expect(row).toMatchObject({
        emailStatus: NotificationEmailStatus.Pending,
        emailAttempts: 1,
      });

      for (let i = 1; i < MAX_EMAIL_ATTEMPTS; i++)
        await worker.processPendingEmails();
      [row] = await rowsFor(applicant.id);
      expect(row).toMatchObject({
        emailStatus: NotificationEmailStatus.Failed,
        emailAttempts: MAX_EMAIL_ATTEMPTS,
      });

      // FAILED satır bir daha denenmez; platform içi bildirim yerinde durur.
      testApp.mail.failing = false;
      expect(await worker.processPendingEmails()).toEqual({
        sent: 0,
        skipped: 0,
        failed: 0,
      });
      expect(testApp.mail.sent).toHaveLength(0);
      expect(row.readAt).toBeNull();
    });

    it('posta sunucusu düzelince bekleyen e-posta gider', async () => {
      const community = await createCommunity(testApp.dataSource);
      const applicant = await createVerifiedUser();
      testApp.mail.failing = true;
      await decide(applicant.id, community.id);
      await worker.processPendingEmails();

      testApp.mail.failing = false;
      expect(await worker.processPendingEmails()).toEqual({
        sent: 1,
        skipped: 0,
        failed: 0,
      });
      const [row] = await rowsFor(applicant.id);
      expect(row).toMatchObject({
        emailStatus: NotificationEmailStatus.Sent,
        emailAttempts: 2,
      });
    });

    it('kullanıcı gönderimden önce e-posta bildirimini kapatırsa ya da hesabını silerse e-posta gitmez', async () => {
      const community = await createCommunity(testApp.dataSource);
      const optingOut = await createVerifiedUser();
      const deleting = await createVerifiedUser();
      await decide(optingOut.id, community.id);
      await decide(deleting.id, community.id);
      const users = testApp.dataSource.getRepository(User);
      await users.update(optingOut.id, { emailNotificationsEnabled: false });
      await users.update(deleting.id, { deletedAt: new Date() });

      expect(await worker.processPendingEmails()).toEqual({
        sent: 0,
        skipped: 2,
        failed: 0,
      });
      expect(testApp.mail.sent).toHaveLength(0);
      for (const user of [optingOut, deleting]) {
        const [row] = await rowsFor(user.id);
        expect(row.emailStatus).toBe(NotificationEmailStatus.Skipped);
      }
    });
  });
});
