import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { CommunityPermission } from '../src/modules/memberships/community-permission.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from '../src/modules/memberships/entities/membership.entity.js';
import {
  Notification,
  NotificationEmailStatus,
  NotificationType,
} from '../src/modules/notifications/entities/notification.entity.js';
import type { User } from '../src/modules/users/entities/user.entity.js';
import { sessionCookie } from './utils/auth.js';
import { truncateAllTables } from './utils/database.js';
import {
  createAdmin,
  createCommunity,
  createMembership,
  createUser,
} from './utils/factories.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

describe('Başvuru kararı (POST /manage/:slug/applications/:id/approve | reject)', () => {
  let testApp: TestApp;
  const ds = () => testApp.dataSource;
  const http = () => request(testApp.app.getHttpServer());
  const rowOf = (id: string) =>
    ds().getRepository(Membership).findOneByOrFail({ id });
  const notificationsOf = (userId: string) =>
    ds().getRepository(Notification).findBy({ userId });

  async function signedIn(overrides: Partial<User> = {}) {
    const user = await createUser(ds(), {
      emailVerifiedAt: new Date(),
      ...overrides,
    });
    return { user, cookie: await sessionCookie(testApp.app, user) };
  }
  const decide = (
    decision: 'approve' | 'reject',
    cookie: string | null,
    slug: string,
    id: string,
  ) => {
    const req = http().post(
      `/api/v1/manage/${slug}/applications/${id}/${decision}`,
    );
    return cookie ? req.set('Cookie', cookie) : req;
  };
  /** Yöneticisi ve bekleyen bir başvurusu olan topluluk. */
  async function setup(permissions = [CommunityPermission.Members]) {
    const community = await createCommunity(ds());
    const admin = await signedIn();
    await createAdmin(ds(), community.id, admin.user.id, permissions);
    const applicant = await signedIn({ fullName: 'Ilgın Aydın' });
    const application = await createMembership(
      ds(),
      community.id,
      applicant.user.id,
      {
        status: MembershipStatus.Pending,
        applicationAnswers: [
          { questionId: randomUUID(), question: 'Neden?', answer: 'Merak.' },
        ],
      },
    );
    return { community, admin, applicant, application };
  }

  beforeAll(async () => {
    testApp = await createTestApp();
    await truncateAllTables(ds());
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  it('kabul edilen kişi üye olur; kararı veren ve tarihi saklanır, bildirim oluşur', async () => {
    const { community, admin, applicant, application } = await setup();

    const response = await decide(
      'approve',
      admin.cookie,
      community.slug,
      application.id,
    ).expect(200);

    const row = await rowOf(application.id);
    expect(row).toMatchObject({
      status: MembershipStatus.Approved,
      role: MembershipRole.Member,
      decidedById: admin.user.id,
      decidedAt: expect.any(Date) as Date,
    });
    expect(response.body).toEqual({
      id: application.id,
      status: 'APPROVED',
      appliedAt: row.createdAt.toISOString(),
      decidedAt: row.decidedAt?.toISOString(),
      applicant: { fullName: 'Ilgın Aydın' },
      answers: application.applicationAnswers,
    });
    expect(JSON.stringify(response.body)).not.toContain(applicant.user.email);
    expect(await notificationsOf(applicant.user.id)).toMatchObject([
      {
        type: NotificationType.MembershipApproved,
        communityId: community.id,
        emailStatus: NotificationEmailStatus.Pending,
      },
    ]);
  });

  it('reddedilen kişi üye olmaz, bildirim alır ve yeniden başvurabilir', async () => {
    const { community, admin, applicant, application } = await setup();

    const response = await decide(
      'reject',
      admin.cookie,
      community.slug,
      application.id,
    ).expect(200);

    expect(response.body).toMatchObject({ status: 'REJECTED' });
    expect((await rowOf(application.id)).status).toBe(
      MembershipStatus.Rejected,
    );
    expect(await notificationsOf(applicant.user.id)).toMatchObject([
      { type: NotificationType.MembershipRejected },
    ]);
    await http()
      .post(`/api/v1/communities/${community.slug}/applications`)
      .set('Cookie', applicant.cookie)
      .send({ answers: [] })
      .expect(201);
  });

  it('karar verilmiş başvuru yeniden işlenemez, ikinci bildirim oluşmaz (#6)', async () => {
    const { community, admin, applicant, application } = await setup();
    await decide(
      'approve',
      admin.cookie,
      community.slug,
      application.id,
    ).expect(200);

    for (const decision of ['approve', 'reject'] as const) {
      const response = await decide(
        decision,
        admin.cookie,
        community.slug,
        application.id,
      ).expect(409);
      expect(response.body).toMatchObject({
        code: 'APPLICATION_ALREADY_DECIDED',
      });
    }
    expect((await rowOf(application.id)).status).toBe(
      MembershipStatus.Approved,
    );
    expect(await notificationsOf(applicant.user.id)).toHaveLength(1);
  });

  it('aynı anda verilen iki karardan yalnızca biri işler', async () => {
    const { community, admin, applicant, application } = await setup();

    const responses = await Promise.all([
      decide('approve', admin.cookie, community.slug, application.id),
      decide('reject', admin.cookie, community.slug, application.id),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([
      200, 409,
    ]);
    expect(await notificationsOf(applicant.user.id)).toHaveLength(1);
  });

  it('MEMBERS izni olmayan yönetici karar veremez: 403, başvuru bekler', async () => {
    const { community, admin, application } = await setup([
      CommunityPermission.Events,
      CommunityPermission.Admins,
    ]);

    const response = await decide(
      'approve',
      admin.cookie,
      community.slug,
      application.id,
    ).expect(403);

    expect(response.body).toMatchObject({
      code: 'COMMUNITY_PERMISSION_REQUIRED',
    });
    expect((await rowOf(application.id)).status).toBe(MembershipStatus.Pending);
  });

  it('oturumsuz 401, başvuranın kendisi 404', async () => {
    const { community, applicant, application } = await setup();

    await decide('approve', null, community.slug, application.id).expect(401);
    await decide(
      'approve',
      applicant.cookie,
      community.slug,
      application.id,
    ).expect(404);
    expect((await rowOf(application.id)).status).toBe(MembershipStatus.Pending);
  });

  it("A'nın yöneticisi B'nin başvurusuna iki adresten de karar veremez: 404", async () => {
    const a = await setup();
    const b = await setup();

    await decide(
      'approve',
      a.admin.cookie,
      a.community.slug,
      b.application.id,
    ).expect(404);
    await decide(
      'approve',
      a.admin.cookie,
      b.community.slug,
      b.application.id,
    ).expect(404);
    expect((await rowOf(b.application.id)).status).toBe(
      MembershipStatus.Pending,
    );
  });

  it('olmayan, biçimsiz ya da geri çekilmiş başvuru 404 döner', async () => {
    const { community, admin, applicant, application } = await setup();
    for (const id of [randomUUID(), 'kimlik-degil']) {
      await decide('approve', admin.cookie, community.slug, id).expect(404);
    }

    await http()
      .delete(`/api/v1/communities/${community.slug}/applications/mine`)
      .set('Cookie', applicant.cookie)
      .expect(204);
    await decide(
      'approve',
      admin.cookie,
      community.slug,
      application.id,
    ).expect(404);
    expect(await notificationsOf(applicant.user.id)).toEqual([]);
  });

  it('e-posta bildirimi kapalı kişiye platform içi bildirim oluşur, e-posta atlanır (#14)', async () => {
    const { community, admin } = await setup();
    const quiet = await signedIn({ emailNotificationsEnabled: false });
    const application = await createMembership(
      ds(),
      community.id,
      quiet.user.id,
      { status: MembershipStatus.Pending },
    );

    await decide(
      'approve',
      admin.cookie,
      community.slug,
      application.id,
    ).expect(200);

    expect(await notificationsOf(quiet.user.id)).toMatchObject([
      { emailStatus: NotificationEmailStatus.Skipped },
    ]);
  });
});
