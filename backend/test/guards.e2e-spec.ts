import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { CurrentCommunity } from '../src/common/decorators/current-community.decorator.js';
import { CurrentPermissions } from '../src/common/decorators/current-permissions.decorator.js';
import { CurrentUser } from '../src/common/decorators/current-user.decorator.js';
import {
  AnyCommunityAdmin,
  RequireAnyCommunityPermission,
  RequireCommunityPermission,
} from '../src/common/decorators/require-community-permission.decorator.js';
import { CommunityAdminGuard } from '../src/common/guards/community-admin.guard.js';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from '../src/common/guards/optional-jwt-auth.guard.js';
import { PlatformAdminGuard } from '../src/common/guards/platform-admin.guard.js';
import { SESSION_COOKIE } from '../src/common/session/session.constants.js';
import type { Community } from '../src/modules/communities/entities/community.entity.js';
import { CommunityPermission } from '../src/modules/memberships/community-permission.js';
import { AdminPermission } from '../src/modules/memberships/entities/admin-permission.entity.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from '../src/modules/memberships/entities/membership.entity.js';
import { User } from '../src/modules/users/entities/user.entity.js';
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

// Yalnızca bu testte var olan uçlar: her biri tek bir guard'ı dener.
@Controller('probe')
class ProbeController {
  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: User) {
    return { id: user.id };
  }

  @Get('optional')
  @UseGuards(OptionalJwtAuthGuard)
  optional(@CurrentUser() user: User | null) {
    return { viewer: user ? user.id : null };
  }

  @Get('platform')
  @UseGuards(PlatformAdminGuard)
  platform(@CurrentUser() user: User) {
    return { id: user.id };
  }
}

@Controller('manage/:communitySlug/probe')
@UseGuards(CommunityAdminGuard)
class ManageProbeController {
  @Get()
  @AnyCommunityAdmin()
  manage(@CurrentUser() user: User, @CurrentCommunity() community: Community) {
    return { userId: user.id, communityId: community.id, slug: community.slug };
  }

  @Get('permissions')
  @AnyCommunityAdmin()
  permissions(@CurrentPermissions() permissions: CommunityPermission[]) {
    return { permissions };
  }

  @Get('events')
  @RequireCommunityPermission(CommunityPermission.Events)
  events() {
    return { ok: true };
  }

  @Get('events-and-members')
  @RequireCommunityPermission(
    CommunityPermission.Events,
    CommunityPermission.Members,
  )
  eventsAndMembers() {
    return { ok: true };
  }

  @Get('events-or-members')
  @RequireAnyCommunityPermission(
    CommunityPermission.Events,
    CommunityPermission.Members,
  )
  eventsOrMembers() {
    return { ok: true };
  }

  // Bilerek izin bildirmiyor: guard böyle bir ucu kimseye açmamalı.
  @Get('undeclared')
  undeclared() {
    return { ok: true };
  }
}

// İzin controller'a yazılınca bütün uçlara uygulanır; uca yazılan onu ezer.
@Controller('manage/:communitySlug/announcements-probe')
@UseGuards(CommunityAdminGuard)
@RequireCommunityPermission(CommunityPermission.Announcements)
class AnnouncementsProbeController {
  @Get()
  list() {
    return { ok: true };
  }

  @Get('open')
  @AnyCommunityAdmin()
  open() {
    return { ok: true };
  }

  @Get('shared')
  @RequireAnyCommunityPermission(
    CommunityPermission.Announcements,
    CommunityPermission.Events,
  )
  shared() {
    return { ok: true };
  }
}

describe("Guard'lar", () => {
  let testApp: TestApp;
  const http = () => request(testApp.app.getHttpServer());
  const cookie = (user: User) => sessionCookie(testApp.app, user);

  beforeAll(async () => {
    testApp = await createTestApp({
      controllers: [
        ProbeController,
        ManageProbeController,
        AnnouncementsProbeController,
      ],
    });
    await truncateAllTables(testApp.dataSource);
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  const UNAUTHENTICATED = {
    statusCode: 401,
    code: 'UNAUTHENTICATED',
    message: 'Bu işlem için giriş yapman gerekiyor.',
  };
  const NOT_FOUND = {
    statusCode: 404,
    code: 'NOT_FOUND',
    message: 'Aradığın kayıt bulunamadı.',
  };

  describe('JwtAuthGuard', () => {
    it('oturum yoksa 401 UNAUTHENTICATED döner', async () => {
      const response = await http().get('/api/v1/probe/me').expect(401);

      expect(response.body).toEqual(UNAUTHENTICATED);
    });

    it('geçerli oturumla kullanıcıyı verir', async () => {
      const user = await createUser(testApp.dataSource);

      const response = await http()
        .get('/api/v1/probe/me')
        .set('Cookie', await cookie(user))
        .expect(200);

      expect(response.body).toEqual({ id: user.id });
    });

    it('imzası bozulmuş token ile 401 döner', async () => {
      const user = await createUser(testApp.dataSource);
      const tampered = (await cookie(user)).slice(0, -3) + 'abc';

      await http().get('/api/v1/probe/me').set('Cookie', tampered).expect(401);
    });

    it('başka anahtarla imzalanmış token ile 401 döner', async () => {
      const user = await createUser(testApp.dataSource);
      const forged = await new JwtService({
        secret: 'saldirganin-kendi-urettigi-otuz-iki-karakterlik-anahtar',
      }).signAsync({ sub: user.id, tv: 0 });

      await http()
        .get('/api/v1/probe/me')
        .set('Cookie', `${SESSION_COOKIE}=${forged}`)
        .expect(401);
    });

    it('süresi dolmuş token ile 401 döner', async () => {
      const user = await createUser(testApp.dataSource);
      const expired = await testApp.app
        .get(JwtService)
        .signAsync({ sub: user.id, tv: 0 }, { expiresIn: -10 });

      await http()
        .get('/api/v1/probe/me')
        .set('Cookie', `${SESSION_COOKIE}=${expired}`)
        .expect(401);
    });

    it('token yalnızca sub, tv, iat ve exp taşır; 7 gün geçerlidir', async () => {
      const user = await createUser(testApp.dataSource, {
        isPlatformAdmin: true,
      });
      const token = (await cookie(user)).split('=')[1];

      const payload: Record<string, unknown> = testApp.app
        .get(JwtService)
        .decode(token);

      expect(Object.keys(payload).sort()).toEqual(['exp', 'iat', 'sub', 'tv']);
      expect(payload.sub).toBe(user.id);
      expect((payload.exp as number) - (payload.iat as number)).toBe(
        7 * 24 * 60 * 60,
      );
    });

    it('token_version artınca eski oturum düşer', async () => {
      const user = await createUser(testApp.dataSource);
      const oldCookie = await cookie(user);
      await http().get('/api/v1/probe/me').set('Cookie', oldCookie).expect(200);

      await testApp.dataSource
        .getRepository(User)
        .increment({ id: user.id }, 'tokenVersion', 1);

      await http().get('/api/v1/probe/me').set('Cookie', oldCookie).expect(401);
    });

    it('silinmiş hesabın oturumu geçersizdir', async () => {
      const user = await createUser(testApp.dataSource);
      const oldCookie = await cookie(user);

      await testApp.dataSource
        .getRepository(User)
        .update({ id: user.id }, { deletedAt: new Date() });

      await http().get('/api/v1/probe/me').set('Cookie', oldCookie).expect(401);
    });
  });

  describe('OptionalJwtAuthGuard', () => {
    it('oturum yoksa hata vermez, kullanıcı null olur', async () => {
      const response = await http().get('/api/v1/probe/optional').expect(200);

      expect(response.body).toEqual({ viewer: null });
    });

    it('oturum varsa kullanıcıyı verir', async () => {
      const user = await createUser(testApp.dataSource);

      const response = await http()
        .get('/api/v1/probe/optional')
        .set('Cookie', await cookie(user))
        .expect(200);

      expect(response.body).toEqual({ viewer: user.id });
    });

    it('geçersiz cookie oturum yokmuş gibi ele alınır', async () => {
      const response = await http()
        .get('/api/v1/probe/optional')
        .set('Cookie', `${SESSION_COOKIE}=bozuk.token.degeri`)
        .expect(200);

      expect(response.body).toEqual({ viewer: null });
    });
  });

  describe('PlatformAdminGuard', () => {
    it('oturum yoksa 401 döner', async () => {
      await http().get('/api/v1/probe/platform').expect(401);
    });

    it('normal kullanıcıya 403 FORBIDDEN döner', async () => {
      const user = await createUser(testApp.dataSource);

      const response = await http()
        .get('/api/v1/probe/platform')
        .set('Cookie', await cookie(user))
        .expect(403);

      expect(response.body).toEqual({
        statusCode: 403,
        code: 'FORBIDDEN',
        message: 'Bu işlem için yetkin yok.',
      });
    });

    it('platform yöneticisini geçirir', async () => {
      const admin = await createUser(testApp.dataSource, {
        isPlatformAdmin: true,
      });

      await http()
        .get('/api/v1/probe/platform')
        .set('Cookie', await cookie(admin))
        .expect(200);
    });
  });

  describe('CommunityAdminGuard', () => {
    let communityA: Community;
    let communityB: Community;
    let adminOfA: User;

    beforeAll(async () => {
      communityA = await createCommunity(testApp.dataSource, {
        slug: 'a-toplulugu',
      });
      communityB = await createCommunity(testApp.dataSource, {
        slug: 'b-toplulugu',
      });
      adminOfA = await createUser(testApp.dataSource);
      await createMembership(testApp.dataSource, communityA.id, adminOfA.id, {
        role: MembershipRole.Admin,
      });
    });

    it('oturum yoksa 401 döner', async () => {
      const response = await http()
        .get('/api/v1/manage/a-toplulugu/probe')
        .expect(401);

      expect(response.body).toEqual(UNAUTHENTICATED);
    });

    it('topluluğun yöneticisini geçirir ve topluluğu verir', async () => {
      const response = await http()
        .get('/api/v1/manage/a-toplulugu/probe')
        .set('Cookie', await cookie(adminOfA))
        .expect(200);

      expect(response.body).toEqual({
        userId: adminOfA.id,
        communityId: communityA.id,
        slug: 'a-toplulugu',
      });
    });

    it("A'nın yöneticisi B'yi yönetemez: 404", async () => {
      const response = await http()
        .get('/api/v1/manage/b-toplulugu/probe')
        .set('Cookie', await cookie(adminOfA))
        .expect(404);

      expect(response.body).toEqual(NOT_FOUND);
    });

    it('olmayan topluluk ile yetkisiz topluluk aynı yanıtı verir', async () => {
      const unknown = await http()
        .get('/api/v1/manage/boyle-bir-topluluk-yok/probe')
        .set('Cookie', await cookie(adminOfA))
        .expect(404);
      const notMine = await http()
        .get('/api/v1/manage/b-toplulugu/probe')
        .set('Cookie', await cookie(adminOfA))
        .expect(404);

      expect(unknown.body).toEqual(notMine.body);
    });

    it('biçimi bozuk topluluk adresi 500 değil 404 döner', async () => {
      for (const slug of ['a%00b', 'A-Toplulugu', 'bosluk%20var']) {
        const response = await http()
          .get(`/api/v1/manage/${slug}/probe`)
          .set('Cookie', await cookie(adminOfA))
          .expect(404);

        expect(response.body).toEqual(NOT_FOUND);
      }
    });

    it('sıradan üye yönetim ucuna giremez: 404', async () => {
      const member = await createUser(testApp.dataSource);
      await createMembership(testApp.dataSource, communityA.id, member.id);

      await http()
        .get('/api/v1/manage/a-toplulugu/probe')
        .set('Cookie', await cookie(member))
        .expect(404);
    });

    it('üye olmayan kullanıcı giremez: 404', async () => {
      const stranger = await createUser(testApp.dataSource);

      await http()
        .get('/api/v1/manage/a-toplulugu/probe')
        .set('Cookie', await cookie(stranger))
        .expect(404);
    });

    it('başvurusu bekleyen kullanıcı giremez: 404', async () => {
      const applicant = await createUser(testApp.dataSource);
      await createMembership(testApp.dataSource, communityA.id, applicant.id, {
        status: MembershipStatus.Pending,
      });

      await http()
        .get('/api/v1/manage/a-toplulugu/probe')
        .set('Cookie', await cookie(applicant))
        .expect(404);
    });

    it('platform yöneticisi olmak topluluk yönetme yetkisi vermez: 404', async () => {
      const platformAdmin = await createUser(testApp.dataSource, {
        isPlatformAdmin: true,
      });

      await http()
        .get('/api/v1/manage/a-toplulugu/probe')
        .set('Cookie', await cookie(platformAdmin))
        .expect(404);
    });

    it('yöneticiliği alınan kullanıcı aynı oturumla artık giremez', async () => {
      const admin = await createUser(testApp.dataSource);
      const membership = await createMembership(
        testApp.dataSource,
        communityB.id,
        admin.id,
        { role: MembershipRole.Admin },
      );
      const sameCookie = await cookie(admin);
      await http()
        .get('/api/v1/manage/b-toplulugu/probe')
        .set('Cookie', sameCookie)
        .expect(200);

      await testApp.dataSource
        .getRepository(Membership)
        .update({ id: membership.id }, { role: MembershipRole.Member });

      await http()
        .get('/api/v1/manage/b-toplulugu/probe')
        .set('Cookie', sameCookie)
        .expect(404);
    });

    it('ayrılan eski yönetici giremez', async () => {
      const admin = await createUser(testApp.dataSource);
      const membership = await createMembership(
        testApp.dataSource,
        communityB.id,
        admin.id,
        { role: MembershipRole.Admin },
      );

      await testApp.dataSource
        .getRepository(Membership)
        .update(
          { id: membership.id },
          { status: MembershipStatus.Left, role: MembershipRole.Member },
        );

      await http()
        .get('/api/v1/manage/b-toplulugu/probe')
        .set('Cookie', await cookie(admin))
        .expect(404);
    });
  });

  describe('Yönetici izinleri (@RequireCommunityPermission)', () => {
    const PERMISSION_REQUIRED = {
      statusCode: 403,
      code: 'COMMUNITY_PERMISSION_REQUIRED',
      message: 'Bu işlem için gereken yönetici iznine sahip değilsin.',
    };
    let community: Community;
    let otherCommunity: Community;

    const manage = (
      path: string,
      sessionCookieValue: string,
      slug = community.slug,
    ) =>
      http()
        .get(`/api/v1/manage/${slug}/${path}`)
        .set('Cookie', sessionCookieValue);

    const adminWith = async (
      permissions: CommunityPermission[],
      target: Community = community,
    ) => {
      const user = await createUser(testApp.dataSource);
      const membership = await createAdmin(
        testApp.dataSource,
        target.id,
        user.id,
        permissions,
      );
      return { user, membership, cookie: await cookie(user) };
    };

    beforeAll(async () => {
      community = await createCommunity(testApp.dataSource);
      otherCommunity = await createCommunity(testApp.dataSource);
    });

    it('izni olan yöneticiyi geçirir', async () => {
      const admin = await adminWith([CommunityPermission.Events]);

      const response = await manage('probe/events', admin.cookie).expect(200);

      expect(response.body).toEqual({ ok: true });
    });

    it('izni olmayan yöneticiye 403 COMMUNITY_PERMISSION_REQUIRED döner', async () => {
      const admin = await adminWith([
        CommunityPermission.Members,
        CommunityPermission.Announcements,
        CommunityPermission.Community,
        CommunityPermission.Admins,
      ]);

      const response = await manage('probe/events', admin.cookie).expect(403);

      expect(response.body).toEqual(PERMISSION_REQUIRED);
    });

    it('hiç izni olmayan yönetici yalnızca herkese açık yönetim uçlarına girer', async () => {
      const admin = await adminWith([]);

      await manage('probe', admin.cookie).expect(200);
      await manage('probe/events', admin.cookie).expect(403);
    });

    it('başka topluluktaki izin sayılmaz', async () => {
      const user = await createUser(testApp.dataSource);
      await createAdmin(testApp.dataSource, community.id, user.id, [
        CommunityPermission.Members,
      ]);
      await createAdmin(testApp.dataSource, otherCommunity.id, user.id, [
        CommunityPermission.Events,
      ]);
      const sessionCookieValue = await cookie(user);

      await manage('probe/events', sessionCookieValue).expect(403);
      await manage(
        'probe/events',
        sessionCookieValue,
        otherCommunity.slug,
      ).expect(200);
    });

    it('birden çok izin isteyen uç hepsini ister', async () => {
      const onlyEvents = await adminWith([CommunityPermission.Events]);
      const both = await adminWith([
        CommunityPermission.Members,
        CommunityPermission.Events,
      ]);

      await manage('probe/events-and-members', onlyEvents.cookie).expect(403);
      await manage('probe/events-and-members', both.cookie).expect(200);
    });

    it('izinlerden birini isteyen uç, herhangi biri olanı geçirir', async () => {
      const path = 'probe/events-or-members';
      const { Events, Members, Admins } = CommunityPermission;

      for (const permissions of [[Events], [Members], [Events, Members]]) {
        await manage(path, (await adminWith(permissions)).cookie).expect(200);
      }
      for (const permissions of [[], [Admins]]) {
        const response = await manage(
          path,
          (await adminWith(permissions)).cookie,
        ).expect(403);
        expect(response.body).toEqual(PERMISSION_REQUIRED);
      }
    });

    it("controller'a yazılan izin bütün uçlarına uygulanır; uca yazılan onu ezer", async () => {
      const withoutPermission = await adminWith([CommunityPermission.Events]);
      const withPermission = await adminWith([
        CommunityPermission.Announcements,
      ]);

      await manage('announcements-probe', withoutPermission.cookie).expect(403);
      await manage('announcements-probe', withPermission.cookie).expect(200);
      await manage('announcements-probe/open', withoutPermission.cookie).expect(
        200,
      );
      await manage(
        'announcements-probe/shared',
        withoutPermission.cookie,
      ).expect(200);
    });

    it('yönetici olmayan, izin isteyen uçta da 404 alır (403 değil)', async () => {
      const member = await createUser(testApp.dataSource);
      await createMembership(testApp.dataSource, community.id, member.id);
      const stranger = await createUser(testApp.dataSource);

      const asMember = await manage(
        'probe/events',
        await cookie(member),
      ).expect(404);
      const asStranger = await manage(
        'probe/events',
        await cookie(stranger),
      ).expect(404);

      expect(asMember.body).toEqual(NOT_FOUND);
      expect(asStranger.body).toEqual(NOT_FOUND);
    });

    it('yöneticilikten düşen eski yöneticinin kalan izin satırları yetki vermez', async () => {
      const admin = await adminWith([CommunityPermission.Events]);
      await testApp.dataSource
        .getRepository(Membership)
        .update({ id: admin.membership.id }, { role: MembershipRole.Member });

      await manage('probe/events', admin.cookie).expect(404);
    });

    it('izni geri alınan yönetici aynı oturumla artık giremez (#48)', async () => {
      const admin = await adminWith([
        CommunityPermission.Events,
        CommunityPermission.Members,
      ]);
      await manage('probe/events', admin.cookie).expect(200);

      await testApp.dataSource.getRepository(AdminPermission).delete({
        membershipId: admin.membership.id,
        permission: CommunityPermission.Events,
      });

      const response = await manage('probe/events', admin.cookie).expect(403);
      expect(response.body).toEqual(PERMISSION_REQUIRED);
    });

    it('sonradan verilen izin aynı oturumda hemen geçerli olur', async () => {
      const admin = await adminWith([CommunityPermission.Members]);
      await manage('probe/events', admin.cookie).expect(403);

      await grantPermissions(testApp.dataSource, admin.membership.id, [
        CommunityPermission.Events,
      ]);

      await manage('probe/events', admin.cookie).expect(200);
    });

    it('@CurrentPermissions izinleri sabit sırayla verir', async () => {
      const admin = await adminWith([
        CommunityPermission.Admins,
        CommunityPermission.Events,
        CommunityPermission.Members,
      ]);

      const response = await manage('probe/permissions', admin.cookie).expect(
        200,
      );

      expect(response.body).toEqual({
        permissions: ['MEMBERS', 'EVENTS', 'ADMINS'],
      });
    });

    describe('izin bildirmeyen yönetim ucu', () => {
      it('bütün izinlere sahip yöneticiye bile açılmaz', async () => {
        const admin = await adminWith(Object.values(CommunityPermission));

        const response = await manage('probe/undeclared', admin.cookie).expect(
          500,
        );

        expect(response.body).toMatchObject({ code: 'INTERNAL_ERROR' });
      });

      it('yönetici olmayana yine 404, oturumsuz isteğe 401 döner', async () => {
        const stranger = await createUser(testApp.dataSource);

        await manage('probe/undeclared', await cookie(stranger)).expect(404);
        await http()
          .get(`/api/v1/manage/${community.slug}/probe/undeclared`)
          .expect(401);
      });
    });
  });
});
