import { ModulesContainer } from '@nestjs/core';
import request from 'supertest';
import { auditManageRoutes } from '../src/common/guards/manage-route-audit.js';
import { CommunityPermission } from '../src/modules/memberships/community-permission.js';
import { MembershipStatus } from '../src/modules/memberships/entities/membership.entity.js';
import {
  EventRegistration,
  RegistrationStatus,
} from '../src/modules/registrations/entities/event-registration.entity.js';
import { sessionCookie } from './utils/auth.js';
import { truncateAllTables } from './utils/database.js';
import {
  createAdmin,
  createAnnouncement,
  createCommunity,
  createEvent,
  createMembership,
  createUser,
  grantPermissions,
} from './utils/factories.js';
import { listRoutes, type Route } from './utils/routes.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

const MANAGE_PREFIX = '/api/v1/manage/:communitySlug/';

/**
 * Topluluklar arası sızıntı taraması (plan 12.2 #1 ve #3).
 * Uçlar elle yazılmaz, çalışan uygulamadan okunur: yeni eklenen yönetim ucu
 * kendiliğinden taramaya girer.
 */
describe('Yönetim uçları başka topluluğa kapalı', () => {
  let testApp: TestApp;
  let routes: Route[];
  const http = () => request(testApp.app.getHttpServer());
  const ds = () => testApp.dataSource;

  beforeAll(async () => {
    testApp = await createTestApp();
    routes = listRoutes(testApp.app).filter(({ path }) =>
      path.startsWith(MANAGE_PREFIX),
    );
  });

  beforeEach(async () => {
    await truncateAllTables(ds());
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  /** Her türden bir kaydı olan topluluk; adreslerdeki kimlikler bunlardan gelir. */
  async function fullCommunity() {
    const community = await createCommunity(ds());
    const admin = await createUser(ds());
    await createAdmin(ds(), community.id, admin.id);

    const otherAdmin = await createUser(ds());
    // İzni `admin` verdi; izni geri alma ucunu da o çağırabilir.
    const otherMembership = await createAdmin(
      ds(),
      community.id,
      otherAdmin.id,
      [],
    );
    await grantPermissions(
      ds(),
      otherMembership.id,
      [CommunityPermission.Events],
      admin.id,
    );
    const memberUser = await createUser(ds());
    const applicant = await createUser(ds());
    const event = await createEvent(ds(), community.id);
    const registration = await ds().getRepository(EventRegistration).save({
      eventId: event.id,
      userId: memberUser.id,
      status: RegistrationStatus.Registered,
    });

    // Anahtar: adresin topluluktan sonraki ilk parçası.
    const ids: Record<string, Record<string, string>> = {
      applications: {
        id: (
          await createMembership(ds(), community.id, applicant.id, {
            status: MembershipStatus.Pending,
          })
        ).id,
      },
      members: {
        id: (await createMembership(ds(), community.id, memberUser.id)).id,
      },
      admins: {
        id: otherMembership.id,
        permission: CommunityPermission.Events,
      },
      events: { id: event.id, regId: registration.id },
      announcements: {
        id: (await createAnnouncement(ds(), community.id, admin.id)).id,
      },
    };

    /** `:communitySlug` ve diğer parametreleri bu topluluğun gerçek kayıtlarıyla doldurur. */
    const urlOf = ({ path }: Route) => {
      const resource = path.slice(MANAGE_PREFIX.length).split('/')[0];
      return path.replace(/:(\w+)/g, (_match, name: string) => {
        if (name === 'communitySlug') return community.slug;
        const value = ids[resource]?.[name];
        if (!value) {
          throw new Error(
            `${path}: ":${name}" için örnek kayıt yok. ` +
              'Yeni yönetim ucu eklediyseniz fullCommunity() içindeki ids alanına ekleyin.',
          );
        }
        return value;
      });
    };

    return { community, admin, memberUser, urlOf };
  }

  async function statusOf(route: Route, url: string, cookie?: string) {
    const req = http()[route.method](url);
    if (cookie) req.set('Cookie', cookie);
    return (await req.send({})).status;
  }

  /** Beklenen durum kodunu vermeyen uçlar, "GET /yol → 200" biçiminde. */
  async function routesNotReturning(
    expected: number,
    urlOf: (route: Route) => string,
    cookie?: string,
  ) {
    const wrong: string[] = [];
    for (const route of routes) {
      const status = await statusOf(route, urlOf(route), cookie);
      if (status !== expected) {
        wrong.push(`${route.method.toUpperCase()} ${route.path} → ${status}`);
      }
    }
    return wrong;
  }

  /** Bütün tabloların içeriği; isteklerin hiçbir şeyi değiştirmediğini görmek için. */
  async function databaseContent() {
    const content: Record<string, unknown> = {};
    for (const { tableName } of ds().entityMetadatas) {
      content[tableName] = await ds().query(
        `SELECT * FROM "${tableName}" t ORDER BY t::text`,
      );
    }
    return content;
  }

  it('tarama bütün yönetim uçlarını buluyor', () => {
    const { checked } = auditManageRoutes(testApp.app.get(ModulesContainer));

    expect(routes.length).toBeGreaterThan(0);
    expect(routes).toHaveLength(checked);
  });

  it("A'nın yöneticisi B'nin hiçbir yönetim ucuna ulaşamaz: hepsi 404, veri değişmez (12.2 #1)", async () => {
    const a = await fullCommunity();
    const b = await fullCommunity();
    const before = await databaseContent();

    const cookie = await sessionCookie(testApp.app, a.admin);
    expect(await routesNotReturning(404, b.urlOf, cookie)).toEqual([]);

    expect(await databaseContent()).toEqual(before);
  });

  it('üye olmayan ve sıradan üye 404, oturumsuz istek 401 alır; veri değişmez (12.2 #3)', async () => {
    const { memberUser, urlOf } = await fullCommunity();
    const stranger = await createUser(ds());
    const before = await databaseContent();

    for (const user of [stranger, memberUser]) {
      const cookie = await sessionCookie(testApp.app, user);
      expect(await routesNotReturning(404, urlOf, cookie)).toEqual([]);
    }
    expect(await routesNotReturning(401, urlOf)).toEqual([]);

    expect(await databaseContent()).toEqual(before);
  });

  it('aynı adresler topluluğun kendi yöneticisine açık: 404 yanlış adresten gelmiyor', async () => {
    // Her uç temiz veriyle denenir; biri diğerinin kaydını değiştirmesin.
    const closed: string[] = [];
    for (const route of routes) {
      const { admin, urlOf } = await fullCommunity();
      const cookie = await sessionCookie(testApp.app, admin);
      const status = await statusOf(route, urlOf(route), cookie);
      // Gövde boş gittiği için 400 olabilir; önemli olan yetki kontrolünü geçmesi.
      if ([401, 403, 404].includes(status) || status >= 500) {
        closed.push(`${route.method.toUpperCase()} ${route.path} → ${status}`);
      }
    }
    expect(closed).toEqual([]);
  });
});
