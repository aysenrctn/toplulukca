import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { Community } from '../src/modules/communities/entities/community.entity.js';
import {
  ALL_COMMUNITY_PERMISSIONS,
  CommunityPermission,
} from '../src/modules/memberships/community-permission.js';
import { AdminPermission } from '../src/modules/memberships/entities/admin-permission.entity.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from '../src/modules/memberships/entities/membership.entity.js';
import {
  Notification,
  NotificationType,
} from '../src/modules/notifications/entities/notification.entity.js';
import type { PlatformCommunityResponse } from '../src/modules/platform/dto/platform-community-responses.dto.js';
import type { User } from '../src/modules/users/entities/user.entity.js';
import { sessionCookie } from './utils/auth.js';
import { truncateAllTables } from './utils/database.js';
import {
  createAdmin,
  createCommunity,
  createMembership,
  createUser,
  grantPermissions,
} from './utils/factories.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

const { Events, Members, Admins } = CommunityPermission;

describe('/platform/communities/:id/admins (plan 7.10)', () => {
  let testApp: TestApp;
  let community: Community;
  let platformAdmin: User;
  let cookie: string;
  const ds = () => testApp.dataSource;

  const call = (
    method: 'post' | 'delete',
    path = '',
    body?: object,
    as: string | null = cookie,
    id = community.id,
  ) => {
    const req = request(testApp.app.getHttpServer())[method](
      `/api/v1/platform/communities/${id}/admins${path}`,
    );
    if (as) void req.set('Cookie', as);
    return req.send(body);
  };
  const add = (email: string) => call('post', '', { email });
  const remove = (userId: string) => call('delete', `/${userId}`);
  const revoke = (userId: string, permission: string) =>
    call('delete', `/${userId}/permissions/${permission}`);

  const verified = (overrides: Partial<User> = {}) =>
    createUser(ds(), { emailVerifiedAt: new Date(), ...overrides });
  async function admin(
    permissions: readonly CommunityPermission[] = ALL_COMMUNITY_PERMISSIONS,
  ) {
    const user = await verified();
    const membership = await createAdmin(
      ds(),
      community.id,
      user.id,
      permissions,
    );
    return { user, membershipId: membership.id };
  }
  const rowsOf = (userId: string) =>
    ds()
      .getRepository(Membership)
      .find({
        where: { userId, communityId: community.id },
        order: { createdAt: 'ASC' },
      });
  const permissionsOf = async (membershipId: string) =>
    (await ds().getRepository(AdminPermission).findBy({ membershipId }))
      .map((row) => row.permission)
      .sort();
  const notificationsOf = async (userId: string) =>
    (await ds().getRepository(Notification).findBy({ userId }))
      .map((row) => row.type)
      .sort();
  const codeOf = (response: { body: unknown }) =>
    (response.body as { code: string }).code;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  beforeEach(async () => {
    await truncateAllTables(ds());
    community = await createCommunity(ds());
    platformAdmin = await verified({ isPlatformAdmin: true });
    cookie = await sessionCookie(testApp.app, platformAdmin);
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  it.each([
    ['post', ''],
    ['delete', `/${randomUUID()}`],
    ['delete', `/${randomUUID()}/permissions/EVENTS`],
  ] as const)(
    '%s admins%s: oturumsuz 401, topluluk yöneticisine 403 (#11)',
    async (method, path) => {
      const { user } = await admin();
      await call(method, path, undefined, null).expect(401);
      await call(
        method,
        path,
        undefined,
        await sessionCookie(testApp.app, user),
      ).expect(403);
    },
  );

  describe('yönetici ekleme', () => {
    it('üye olmayan kişiyi üye ve bütün izinlerle yönetici yapar; herkese bildirim gider', async () => {
      const current = await admin();
      const user = await verified({ fullName: 'Zeynep' });

      const response = await add(`  ${user.email.toUpperCase()} `).expect(200);

      const admins = (response.body as PlatformCommunityResponse).admins;
      expect(admins.find((item) => item.userId === user.id)).toEqual({
        userId: user.id,
        fullName: 'Zeynep',
        permissions: ALL_COMMUNITY_PERMISSIONS.map((permission) => ({
          permission,
          source: 'PLATFORM',
        })),
      });
      expect(JSON.stringify(response.body)).not.toContain(user.email);
      const [row] = await rowsOf(user.id);
      expect(row).toMatchObject({
        status: MembershipStatus.Approved,
        role: MembershipRole.Admin,
        decidedById: platformAdmin.id,
      });
      for (const id of [user.id, current.user.id]) {
        expect(await notificationsOf(id)).toEqual([
          NotificationType.AdminPermissionsChanged,
        ]);
      }
    });

    it('üyeyi yönetici yapar; üyelik satırı ve üye olduğu tarih değişmez', async () => {
      const user = await verified();
      const decidedAt = new Date('2026-10-01T09:00:00Z');
      const before = await createMembership(ds(), community.id, user.id, {
        decidedAt,
      });

      await add(user.email).expect(200);

      const rows = await rowsOf(user.id);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        id: before.id,
        role: MembershipRole.Admin,
        decidedAt,
        decidedById: null,
      });
    });

    it('bekleyen başvuruyu kabul edilmiş sayar; cevaplar kalır, iki bildirim de gider', async () => {
      const user = await verified();
      const answers = [
        { questionId: randomUUID(), question: 'Neden?', answer: 'Merak.' },
      ];
      await createMembership(ds(), community.id, user.id, {
        status: MembershipStatus.Pending,
        applicationAnswers: answers,
      });

      await add(user.email).expect(200);

      const rows = await rowsOf(user.id);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        status: MembershipStatus.Approved,
        role: MembershipRole.Admin,
        applicationAnswers: answers,
        decidedById: platformAdmin.id,
      });
      expect(await notificationsOf(user.id)).toEqual([
        NotificationType.AdminPermissionsChanged,
        NotificationType.MembershipApproved,
      ]);
    });

    it('daha önce ayrılmış ya da reddedilmiş kişi için yeni satır açar', async () => {
      const user = await verified();
      await createMembership(ds(), community.id, user.id, {
        status: MembershipStatus.Left,
      });

      await add(user.email).expect(200);

      expect((await rowsOf(user.id)).map((row) => row.status)).toEqual([
        MembershipStatus.Left,
        MembershipStatus.Approved,
      ]);
    });

    it('tam o anda başvuran kişi de tek satırla yönetici olur', async () => {
      const user = await verified();
      // Başvuru yazılmış ama henüz kesinleşmemiş: ekleme onu göremez, aynı kişiye satır
      // açarken benzersizlik kuralında bekler.
      const applying = ds().createQueryRunner();
      await applying.startTransaction();
      try {
        await applying.manager.save(Membership, {
          communityId: community.id,
          userId: user.id,
          status: MembershipStatus.Pending,
        });
        const adding = add(user.email).then((response) => response);
        await new Promise((resolve) => setTimeout(resolve, 400));
        await applying.commitTransaction();

        expect((await adding).status).toBe(200);
      } finally {
        if (applying.isTransactionActive) await applying.rollbackTransaction();
        await applying.release();
      }

      const rows = await rowsOf(user.id);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        status: MembershipStatus.Approved,
        role: MembershipRole.Admin,
      });
    });

    it('zaten yönetici olan kişi 409; kısıtlı izinleri genişlemez', async () => {
      await admin();
      const helper = await admin([Events]);

      const response = await add(helper.user.email).expect(409);

      expect(codeOf(response)).toBe('MEMBERSHIP_ALREADY_ADMIN');
      expect(await permissionsOf(helper.membershipId)).toEqual([Events]);
    });

    it('hesap yoksa USER_NOT_FOUND, adresi doğrulanmamışsa EMAIL_NOT_VERIFIED', async () => {
      const unverified = await createUser(ds());

      expect(codeOf(await add('yok@example.com').expect(404))).toBe(
        'USER_NOT_FOUND',
      );
      expect(codeOf(await add(unverified.email).expect(403))).toBe(
        'EMAIL_NOT_VERIFIED',
      );
      expect(await rowsOf(unverified.id)).toEqual([]);
    });

    it('geçersiz e-posta 400; olmayan ya da biçimsiz topluluk 404', async () => {
      const user = await verified();
      await add('eposta-degil').expect(400);
      for (const id of [randomUUID(), 'bozuk']) {
        const body = { email: user.email };
        const response = await call('post', '', body, cookie, id).expect(404);
        expect(codeOf(response)).toBe('NOT_FOUND');
      }
    });
  });

  describe('yönetici çıkarma', () => {
    it('yöneticiliği alır, kişi üye kalır ve paneli açamaz (#35)', async () => {
      const stays = await admin();
      const goes = await admin();

      const response = await remove(goes.user.id).expect(200);

      expect(
        (response.body as PlatformCommunityResponse).admins.map(
          (item) => item.userId,
        ),
      ).toEqual([stays.user.id]);
      expect((await rowsOf(goes.user.id))[0]).toMatchObject({
        status: MembershipStatus.Approved,
        role: MembershipRole.Member,
      });
      expect(await permissionsOf(goes.membershipId)).toEqual([]);
      await request(testApp.app.getHttpServer())
        .get(`/api/v1/manage/${community.slug}/overview`)
        .set('Cookie', await sessionCookie(testApp.app, goes.user))
        .expect(404);
      for (const id of [stays.user.id, goes.user.id]) {
        expect(await notificationsOf(id)).toEqual([
          NotificationType.AdminPermissionsChanged,
        ]);
      }
    });

    it('tek yönetici çıkarılamaz: 409 LAST_ADMIN_CANNOT_BE_REMOVED (#32)', async () => {
      const last = await admin();

      const response = await remove(last.user.id).expect(409);

      expect(codeOf(response)).toBe('LAST_ADMIN_CANNOT_BE_REMOVED');
      expect((await rowsOf(last.user.id))[0].role).toBe(MembershipRole.Admin);
    });

    it('ADMINS iznine sahip son yönetici çıkarılamaz: 409 LAST_ADMIN_MANAGER', async () => {
      const manager = await admin();
      const helper = await admin([Events]);

      expect(codeOf(await remove(manager.user.id).expect(409))).toBe(
        'LAST_ADMIN_MANAGER',
      );
      await remove(helper.user.id).expect(200);
    });

    it('iki yönetici aynı anda çıkarılmak istenirse biri kalır', async () => {
      const people = [await admin(), await admin()];

      const responses = await Promise.all(
        people.map(({ user }) => remove(user.id)),
      );

      expect(responses.map((response) => response.status).sort()).toEqual([
        200, 409,
      ]);
    });

    it('üye, başka topluluğun yöneticisi ve biçimsiz kimlik 404', async () => {
      await admin();
      const member = await verified();
      await createMembership(ds(), community.id, member.id);
      const other = await createCommunity(ds());
      const foreign = await verified();
      await createAdmin(ds(), other.id, foreign.id);

      for (const id of [member.id, foreign.id, 'bozuk']) {
        await remove(id).expect(404);
      }
    });
  });

  describe('izin geri alma (karar #21)', () => {
    it('platformun verdiği izni geri alır; son izni giden üye olur', async () => {
      await admin();
      const helper = await admin([Events, Members]);

      const response = await revoke(helper.user.id, 'EVENTS').expect(200);
      expect(
        (response.body as PlatformCommunityResponse).admins.find(
          (item) => item.userId === helper.user.id,
        )?.permissions,
      ).toEqual([{ permission: 'MEMBERS', source: 'PLATFORM' }]);

      await revoke(helper.user.id, 'MEMBERS').expect(200);
      expect((await rowsOf(helper.user.id))[0].role).toBe(
        MembershipRole.Member,
      );
    });

    it('yöneticinin verdiği izne, veren yönetici olduğu sürece dokunamaz', async () => {
      const granter = await admin();
      const helper = await admin([]);
      await grantPermissions(
        ds(),
        helper.membershipId,
        [Events],
        granter.user.id,
      );

      const response = await revoke(helper.user.id, 'EVENTS').expect(403);

      expect(codeOf(response)).toBe('PERMISSION_NOT_GRANTABLE');
      expect(await permissionsOf(helper.membershipId)).toEqual([Events]);
    });

    it('veren ayrıldıysa: toplulukta geri alabilecek yönetici varken 403, yokken geri alır', async () => {
      const former = await verified();
      const manager = await admin([Admins]);
      const helper = await admin([]);
      for (const { membershipId } of [manager, helper]) {
        await grantPermissions(ds(), membershipId, [Events], former.id);
      }

      // helper'ın iznini manager geri alabilir; manager'ınkini toplulukta kimse alamaz.
      expect(codeOf(await revoke(helper.user.id, 'EVENTS').expect(403))).toBe(
        'PERMISSION_NOT_GRANTABLE',
      );
      await revoke(manager.user.id, 'EVENTS').expect(200);
      expect(await permissionsOf(manager.membershipId)).toEqual([Admins]);
    });

    it('son ADMINS izni geri alınamaz: 409 LAST_ADMIN_MANAGER', async () => {
      const manager = await admin();
      await admin([Events]);

      const response = await revoke(manager.user.id, 'ADMINS').expect(409);

      expect(codeOf(response)).toBe('LAST_ADMIN_MANAGER');
    });

    it('kişide olmayan izin ve tanınmayan izin adı 404', async () => {
      await admin();
      const helper = await admin([Events]);

      await revoke(helper.user.id, 'MEMBERS').expect(404);
      await revoke(helper.user.id, 'HER_SEY').expect(404);
      await revoke(randomUUID(), 'EVENTS').expect(404);
    });
  });
});
