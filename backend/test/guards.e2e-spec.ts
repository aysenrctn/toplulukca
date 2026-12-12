import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { CurrentCommunity } from '../src/common/decorators/current-community.decorator.js';
import { CurrentUser } from '../src/common/decorators/current-user.decorator.js';
import { CommunityAdminGuard } from '../src/common/guards/community-admin.guard.js';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from '../src/common/guards/optional-jwt-auth.guard.js';
import { PlatformAdminGuard } from '../src/common/guards/platform-admin.guard.js';
import { SESSION_COOKIE } from '../src/common/session/session.constants.js';
import type { Community } from '../src/modules/communities/entities/community.entity.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from '../src/modules/memberships/entities/membership.entity.js';
import { User } from '../src/modules/users/entities/user.entity.js';
import { sessionCookie } from './utils/auth.js';
import { truncateAllTables } from './utils/database.js';
import {
  createCommunity,
  createMembership,
  createUser,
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
  manage(@CurrentUser() user: User, @CurrentCommunity() community: Community) {
    return { userId: user.id, communityId: community.id, slug: community.slug };
  }
}

describe("Guard'lar", () => {
  let testApp: TestApp;
  const http = () => request(testApp.app.getHttpServer());
  const cookie = (user: User) => sessionCookie(testApp.app, user);

  beforeAll(async () => {
    testApp = await createTestApp({
      controllers: [ProbeController, ManageProbeController],
    });
    await truncateAllTables(testApp.dataSource);
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  const UNAUTHENTICATED = {
    statusCode: 401,
    code: 'UNAUTHENTICATED',
    message: 'Bu işlem için giriş yapmanız gerekiyor.',
  };
  const NOT_FOUND = {
    statusCode: 404,
    code: 'NOT_FOUND',
    message: 'Aradığınız kayıt bulunamadı.',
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
        message: 'Bu işlem için yetkiniz yok.',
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
});
