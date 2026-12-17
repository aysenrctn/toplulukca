import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { Community } from '../src/modules/communities/entities/community.entity.js';
import {
  ALL_COMMUNITY_PERMISSIONS,
  CommunityPermission,
} from '../src/modules/memberships/community-permission.js';
import type { CommunityAdminListResponse } from '../src/modules/memberships/dto/community-admin-responses.dto.js';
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

const { Members, Events, Announcements, Admins } = CommunityPermission;

interface Person {
  user: User;
  cookie: string;
  /** Üyelik kimliği. */
  id: string;
}

describe('Yöneticiler ve izinleri (plan 3.4)', () => {
  let testApp: TestApp;
  let community: Community;
  const ds = () => testApp.dataSource;
  const http = () => request(testApp.app.getHttpServer());

  async function person(
    place: (user: User) => Promise<Membership>,
    overrides: Partial<User> = {},
  ): Promise<Person> {
    const user = await createUser(ds(), {
      emailVerifiedAt: new Date(),
      ...overrides,
    });
    const { id } = await place(user);
    return { user, cookie: await sessionCookie(testApp.app, user), id };
  }
  const member = (overrides: Partial<User> = {}, where = community) =>
    person((user) => createMembership(ds(), where.id, user.id), overrides);
  /** İzinleri platformdan gelen yönetici. */
  const admin = (
    permissions: readonly CommunityPermission[] = ALL_COMMUNITY_PERMISSIONS,
    where = community,
  ) => person((user) => createAdmin(ds(), where.id, user.id, permissions));
  /** İzinlerini `by` adlı yöneticiden almış yönetici. */
  async function adminBy(by: Person, permissions: CommunityPermission[]) {
    const created = await admin([]);
    await grantPermissions(ds(), created.id, permissions, by.user.id);
    return created;
  }

  const call = (
    method: 'get' | 'post' | 'delete',
    who: Person | null,
    path: string,
    body?: object,
    slug = community.slug,
  ) => {
    const req = http()[method](`/api/v1/manage/${slug}/${path}`);
    if (who) void req.set('Cookie', who.cookie);
    return req.send(body);
  };
  const promote = (
    who: Person,
    target: { id: string },
    permissions: unknown = [Events],
  ) => call('post', who, `members/${target.id}/admin`, { permissions });
  const grant = (who: Person, target: Person, permissions: unknown) =>
    call('post', who, `admins/${target.id}/permissions`, { permissions });
  const revoke = (who: Person, target: Person, permission: string) =>
    call('delete', who, `admins/${target.id}/permissions/${permission}`);
  const stepDown = (who: Person) => call('delete', who, 'admins/me');
  const leave = (who: Person) =>
    http()
      .delete(`/api/v1/communities/${community.slug}/membership`)
      .set('Cookie', who.cookie);

  const permissionsOf = async (target: { id: string }) =>
    (
      await ds()
        .getRepository(AdminPermission)
        .findBy({ membershipId: target.id })
    )
      .map((row) => row.permission)
      .sort();
  const membershipOf = (target: { id: string }) =>
    ds().getRepository(Membership).findOneByOrFail({ id: target.id });
  /** Yönetici değişikliği bildirimi alanlar. */
  const notified = async () =>
    (await ds().getRepository(Notification).find())
      .filter((row) => row.type === NotificationType.AdminPermissionsChanged)
      .map((row) => row.userId)
      .sort();
  const idsOf = (...people: Person[]) =>
    people.map((item) => item.user.id).sort();
  const codeOf = (response: { body: unknown }) =>
    (response.body as { code: string }).code;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  beforeEach(async () => {
    await truncateAllTables(ds());
    community = await createCommunity(ds());
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  describe('erişim', () => {
    const paths = [
      ['get', 'admins'],
      ['post', `members/${randomUUID()}/admin`],
      ['post', `admins/${randomUUID()}/permissions`],
      ['delete', `admins/${randomUUID()}/permissions/EVENTS`],
      ['delete', 'admins/me'],
    ] as const;

    it.each(paths)(
      '%s %s: oturumsuz 401; sıradan üye ve başka topluluğun yöneticisi 404',
      async (method, path) => {
        const other = await createCommunity(ds());
        await call(method, null, path).expect(401);
        await call(method, await member(), path).expect(404);
        await call(method, await admin(undefined, other), path).expect(404);
      },
    );

    it('ADMINS izni olmayan yönetici listeyi görür, yönetici yapamaz ve izin veremez', async () => {
      await admin();
      const helper = await admin([Events, Members]);
      const target = await member();

      await call('get', helper, 'admins').expect(200);
      expect(codeOf(await promote(helper, target).expect(403))).toBe(
        'COMMUNITY_PERMISSION_REQUIRED',
      );
      expect(codeOf(await grant(helper, helper, [Events]).expect(403))).toBe(
        'COMMUNITY_PERMISSION_REQUIRED',
      );
      expect((await membershipOf(target)).role).toBe(MembershipRole.Member);
    });
  });

  describe('GET /manage/:slug/admins', () => {
    it('yöneticileri, izinlerini ve her izni kimin verdiğini döner', async () => {
      const boss = await person(
        (user) => createAdmin(ds(), community.id, user.id, [Admins, Events]),
        { fullName: 'Şule' },
      );
      const gone = await member();
      const helper = await person(
        (user) =>
          createMembership(ds(), community.id, user.id, {
            role: MembershipRole.Admin,
          }),
        { fullName: 'Çağrı' },
      );
      await grantPermissions(ds(), helper.id, [Events], boss.user.id);
      await grantPermissions(ds(), helper.id, [Members], gone.user.id);
      await member();

      const response = await call('get', helper, 'admins').expect(200);

      expect(response.body).toEqual({
        items: [
          {
            id: helper.id,
            fullName: 'Çağrı',
            isMe: true,
            permissions: [
              {
                permission: 'MEMBERS',
                source: 'FORMER_ADMIN',
                grantedBy: null,
              },
              { permission: 'EVENTS', source: 'ADMIN', grantedBy: boss.id },
            ],
          },
          {
            id: boss.id,
            fullName: 'Şule',
            isMe: false,
            permissions: [
              { permission: 'EVENTS', source: 'PLATFORM', grantedBy: null },
              { permission: 'ADMINS', source: 'PLATFORM', grantedBy: null },
            ],
          },
        ],
      });
    });

    it('izni veren başka bir toplulukta yönetici olsa da burada değilse FORMER_ADMIN sayılır', async () => {
      const boss = await admin();
      const other = await createCommunity(ds());
      const elsewhere = await admin(undefined, other);
      const helper = await adminBy(elsewhere, [Events]);

      const { items } = (await call('get', boss, 'admins').expect(200))
        .body as CommunityAdminListResponse;

      expect(
        items.find((item) => item.id === helper.id)?.permissions,
      ).toMatchObject([{ source: 'FORMER_ADMIN' }]);
    });
  });

  describe('üyeyi yönetici yapma', () => {
    it('seçilen izinlerle yönetici olur, paneli kullanır; herkese bildirim gider', async () => {
      const boss = await admin();
      const helper = await admin([Events]);
      const target = await member();

      const response = await promote(boss, target, [
        Announcements,
        Events,
      ]).expect(200);

      expect(
        (response.body as CommunityAdminListResponse).items.find(
          (item) => item.id === target.id,
        ),
      ).toMatchObject({
        permissions: [
          { permission: 'EVENTS', source: 'ADMIN', grantedBy: boss.id },
          { permission: 'ANNOUNCEMENTS', source: 'ADMIN', grantedBy: boss.id },
        ],
      });
      await call('get', target, 'overview').expect(200);
      await call('get', target, 'members').expect(403);
      expect(await notified()).toEqual(idsOf(boss, helper, target));
    });

    it('kendinde olmayan izni veremez; izinlerden biri bile eksikse hiçbiri yazılmaz (#44)', async () => {
      const boss = await admin([Admins, Events]);
      const target = await member();

      const response = await promote(boss, target, [Events, Members]).expect(
        403,
      );

      expect(codeOf(response)).toBe('PERMISSION_NOT_GRANTABLE');
      expect((await membershipOf(target)).role).toBe(MembershipRole.Member);
      expect(await permissionsOf(target)).toEqual([]);
      expect(await notified()).toEqual([]);
    });

    it("B'nin üyesi, üye olmayan ve başvurusu bekleyen kişi 404 (#46)", async () => {
      const boss = await admin();
      const other = await createCommunity(ds());
      const foreign = await member({}, other);
      const pending = await person((user) =>
        createMembership(ds(), community.id, user.id, {
          status: MembershipStatus.Pending,
        }),
      );

      for (const id of [foreign.id, pending.id, randomUUID(), 'bozuk']) {
        await promote(boss, { id }).expect(404);
      }
      expect((await membershipOf(foreign)).role).toBe(MembershipRole.Member);
    });

    it('e-postası doğrulanmamış üye yönetici yapılamaz', async () => {
      const boss = await admin();
      const target = await member({ emailVerifiedAt: null });

      const response = await promote(boss, target).expect(403);

      expect(codeOf(response)).toBe('EMAIL_NOT_VERIFIED');
      expect((await membershipOf(target)).role).toBe(MembershipRole.Member);
    });

    it('zaten yönetici olan kişi için 409; izinleri değişmez', async () => {
      const boss = await admin();
      const helper = await admin([Events]);

      const response = await promote(boss, helper, [Members]).expect(409);

      expect(codeOf(response)).toBe('MEMBERSHIP_ALREADY_ADMIN');
      expect(await permissionsOf(helper)).toEqual([Events]);
    });

    it.each([
      [undefined],
      [[]],
      [['HER_SEY']],
      [['EVENTS', 'EVENTS']],
      ['EVENTS'],
    ])('geçersiz izin listesi 400: %j', async (permissions) => {
      const boss = await admin();
      const target = await member();
      const response = await call('post', boss, `members/${target.id}/admin`, {
        permissions,
      }).expect(400);
      expect(codeOf(response)).toBe('VALIDATION_ERROR');
    });

    it('aynı anda ayrılan üye yönetici olarak kalmaz', async () => {
      const boss = await admin();
      const target = await member();

      const [promoted, left] = await Promise.all([
        promote(boss, target),
        leave(target),
      ]);

      // Sıra hangisi olursa olsun kişi ayrılmış olur; yönetici yapma önce işlediyse
      // ayrılma onu yönetici olarak bulur ve izinlerini de siler.
      expect(left.status).toBe(204);
      expect([200, 404]).toContain(promoted.status);
      expect(await membershipOf(target)).toMatchObject({
        status: MembershipStatus.Left,
        role: MembershipRole.Member,
      });
      expect(await permissionsOf(target)).toEqual([]);
    });
  });

  describe('izin verme', () => {
    it('yeni izni ekler; ilgili kişiye ve bütün yöneticilere bildirim gider (#49)', async () => {
      const boss = await admin();
      const helper = await admin([Events]);
      const third = await admin([Members]);

      await grant(boss, helper, [Members]).expect(200);

      expect(await permissionsOf(helper)).toEqual([Events, Members]);
      await call('get', helper, 'members').expect(200);
      expect(await notified()).toEqual(idsOf(boss, helper, third));
    });

    it('var olan izin kimin verdiğini değiştirmez; yeni bir şey yoksa bildirim oluşmaz', async () => {
      const boss = await admin();
      const helper = await admin([Events]);

      await grant(boss, helper, [Events]).expect(200);

      const [row] = await ds()
        .getRepository(AdminPermission)
        .findBy({ membershipId: helper.id });
      expect(row.grantedById).toBeNull();
      expect(await notified()).toEqual([]);
    });

    it('kendinde olmayan izni veremez: 403 PERMISSION_NOT_GRANTABLE (#44)', async () => {
      const boss = await admin([Admins]);
      const helper = await admin([Events]);

      const response = await grant(boss, helper, [Members]).expect(403);

      expect(codeOf(response)).toBe('PERMISSION_NOT_GRANTABLE');
      expect(await permissionsOf(helper)).toEqual([Events]);
    });

    it('kendine izin veremez', async () => {
      const boss = await admin([Admins]);

      const response = await grant(boss, boss, [Members]).expect(403);

      expect(codeOf(response)).toBe('PERMISSION_NOT_GRANTABLE');
      expect(await permissionsOf(boss)).toEqual([Admins]);
    });

    it('sıradan üyeye ya da başka topluluğun yöneticisine bu yolla izin verilemez: 404', async () => {
      const boss = await admin();
      const other = await createCommunity(ds());
      const foreign = await admin([Events], other);

      await grant(boss, await member(), [Events]).expect(404);
      await grant(boss, foreign, [Members]).expect(404);
      expect(await permissionsOf(foreign)).toEqual([Events]);
    });
  });

  describe('izin geri alma', () => {
    it('veren geri alır; kişi bir sonraki istekte o işi yapamaz (#48)', async () => {
      const boss = await admin();
      const helper = await adminBy(boss, [Events, Members]);
      await call('get', helper, 'members').expect(200);

      await revoke(boss, helper, 'MEMBERS').expect(204);

      expect(codeOf(await call('get', helper, 'members').expect(403))).toBe(
        'COMMUNITY_PERMISSION_REQUIRED',
      );
      expect(await permissionsOf(helper)).toEqual([Events]);
      expect(await notified()).toEqual(idsOf(boss, helper));
    });

    it('son izni de alınan kişi üyeliğe döner, paneli açamaz; yine de bildirim alır (#35)', async () => {
      const boss = await admin();
      const helper = await adminBy(boss, [Events]);

      await revoke(boss, helper, 'EVENTS').expect(204);

      expect(await membershipOf(helper)).toMatchObject({
        status: MembershipStatus.Approved,
        role: MembershipRole.Member,
      });
      await call('get', helper, 'overview').expect(404);
      expect(await notified()).toEqual(idsOf(boss, helper));
    });

    it('başkasının verdiği izni, veren yönetici olduğu sürece geri alamaz (#45)', async () => {
      const boss = await admin();
      const granter = await admin();
      const helper = await adminBy(granter, [Events]);

      const response = await revoke(boss, helper, 'EVENTS').expect(403);

      expect(codeOf(response)).toBe('PERMISSION_NOT_GRANTABLE');
      expect(await permissionsOf(helper)).toEqual([Events]);
      expect(await notified()).toEqual([]);
    });

    it('platformun verdiği izni topluluk yöneticisi geri alamaz', async () => {
      const boss = await admin();
      const helper = await admin([Events]);

      const response = await revoke(boss, helper, 'EVENTS').expect(403);

      expect(codeOf(response)).toBe('PERMISSION_NOT_GRANTABLE');
      expect(await permissionsOf(helper)).toEqual([Events]);
    });

    it('veren ADMINS iznini yitirse de yönetici kaldıkça verdiğini geri alır', async () => {
      await admin();
      const granter = await admin([Events]);
      const helper = await adminBy(granter, [Events, Members]);

      await revoke(granter, helper, 'EVENTS').expect(204);

      expect(await permissionsOf(helper)).toEqual([Members]);
    });

    it('veren ayrılınca izni ADMINS izni olan geri alır, olmayan alamaz (#50)', async () => {
      const boss = await admin();
      const granter = await admin();
      const helper = await adminBy(granter, [Events, Members]);
      const bystander = await admin([Events]);
      await leave(granter).expect(204);

      const response = await revoke(bystander, helper, 'EVENTS').expect(403);
      expect(codeOf(response)).toBe('PERMISSION_NOT_GRANTABLE');
      expect(await permissionsOf(helper)).toEqual([Events, Members]);

      await revoke(boss, helper, 'EVENTS').expect(204);
      expect(await permissionsOf(helper)).toEqual([Members]);
    });

    it('herkes kendi iznini bırakabilir; son iznini bırakan üye olur', async () => {
      await admin();
      const helper = await admin([Events, Members]);

      await revoke(helper, helper, 'EVENTS').expect(204);
      expect(await permissionsOf(helper)).toEqual([Members]);
      await revoke(helper, helper, 'MEMBERS').expect(204);
      expect((await membershipOf(helper)).role).toBe(MembershipRole.Member);
    });

    it('son ADMINS sahibi bu izni bırakamaz, başkası da ondan alamaz (#47)', async () => {
      const granter = await admin([Events]);
      const last = await adminBy(granter, [Admins, Events]);

      for (const who of [last, granter]) {
        const response = await revoke(who, last, 'ADMINS').expect(409);
        expect(codeOf(response)).toBe('LAST_ADMIN_MANAGER');
      }
      expect(await permissionsOf(last)).toEqual([Admins, Events]);
    });

    it('birbirinin ADMINS iznini aynı anda alan iki yöneticiden yalnızca biri başarır', async () => {
      const first = await admin([Events]);
      const second = await admin([Events]);
      await grantPermissions(ds(), first.id, [Admins], second.user.id);
      await grantPermissions(ds(), second.id, [Admins], first.user.id);

      const responses = await Promise.all([
        revoke(first, second, 'ADMINS'),
        revoke(second, first, 'ADMINS'),
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([
        204, 409,
      ]);
      expect(
        await ds()
          .getRepository(AdminPermission)
          .countBy({ permission: Admins }),
      ).toBe(1);
    });

    it("olmayan izin, tanınmayan izin adı ve B'nin yöneticisi 404", async () => {
      const boss = await admin();
      const helper = await adminBy(boss, [Events]);
      const other = await createCommunity(ds());
      const foreign = await admin([Events], other);

      await revoke(boss, helper, 'MEMBERS').expect(404);
      await revoke(boss, helper, 'HER_SEY').expect(404);
      await revoke(boss, foreign, 'EVENTS').expect(404);
      expect(await permissionsOf(foreign)).toEqual([Events]);
    });

    it('bir yöneticinin yöneticiliğini doğrudan alan uç yoktur (#45)', async () => {
      const boss = await admin();
      const helper = await admin([Events]);

      await call('delete', boss, `admins/${helper.id}`).expect(404);
      expect((await membershipOf(helper)).role).toBe(MembershipRole.Admin);
    });
  });

  describe('yöneticiliği bırakma', () => {
    it('üye olarak kalır, izinleri silinir; kalan yöneticilere de bildirim gider', async () => {
      const boss = await admin();
      const helper = await admin();

      await stepDown(helper).expect(204);

      expect(await membershipOf(helper)).toMatchObject({
        status: MembershipStatus.Approved,
        role: MembershipRole.Member,
      });
      expect(await permissionsOf(helper)).toEqual([]);
      expect(await notified()).toEqual(idsOf(boss, helper));
    });

    it('ADMINS iznine sahip son yönetici bırakamaz: 409 LAST_ADMIN_MANAGER (#47)', async () => {
      const last = await admin();
      await admin([Events]);

      const response = await stepDown(last).expect(409);

      expect(codeOf(response)).toBe('LAST_ADMIN_MANAGER');
      expect((await membershipOf(last)).role).toBe(MembershipRole.Admin);
    });

    it('son iki yönetici aynı anda bırakmak isterse yalnızca biri bırakır', async () => {
      const people = [await admin(), await admin()];

      const responses = await Promise.all(people.map(stepDown));

      expect(responses.map((response) => response.status).sort()).toEqual([
        204, 409,
      ]);
    });
  });

  it('yönetici topluluktan ayrılınca kendisine ve kalan yöneticilere bildirim gider; üye ayrılınca gitmez', async () => {
    const boss = await admin();
    const helper = await admin([Events]);

    await leave(await member()).expect(204);
    expect(await notified()).toEqual([]);

    await leave(helper).expect(204);
    expect(await notified()).toEqual(idsOf(boss, helper));
  });
});
