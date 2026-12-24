import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { Community } from '../src/modules/communities/entities/community.entity.js';
import { normalizeSearch } from '../src/common/utils/normalize-search.js';
import { normalizeSearchSql } from '../src/common/utils/normalize-search-sql.js';
import { CommunityPermission } from '../src/modules/memberships/community-permission.js';
import type { MemberListResponse } from '../src/modules/memberships/dto/membership-responses.dto.js';
import { AdminPermission } from '../src/modules/memberships/entities/admin-permission.entity.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from '../src/modules/memberships/entities/membership.entity.js';
import { MembershipsService } from '../src/modules/memberships/memberships.service.js';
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

describe('Başvuru ve üyelik', () => {
  let testApp: TestApp;
  const http = () => request(testApp.app.getHttpServer());
  const ds = () => testApp.dataSource;
  const memberships = () => ds().getRepository(Membership);

  /** E-postası doğrulanmış kullanıcı ve oturum cookie'si. */
  async function signedIn(overrides: Partial<User> = {}) {
    const user = await createUser(ds(), {
      emailVerifiedAt: new Date(),
      ...overrides,
    });
    return { user, cookie: await sessionCookie(testApp.app, user) };
  }

  const apply = (cookie: string, slug: string, body?: object) =>
    http()
      .post(`/api/v1/communities/${slug}/applications`)
      .set('Cookie', cookie)
      .send(body);
  const withdraw = (cookie: string, slug: string) =>
    http()
      .delete(`/api/v1/communities/${slug}/applications/mine`)
      .set('Cookie', cookie);
  const leave = (cookie: string, slug: string) =>
    http()
      .delete(`/api/v1/communities/${slug}/membership`)
      .set('Cookie', cookie);
  const mine = (cookie: string, query = '') =>
    http().get(`/api/v1/me/memberships${query}`).set('Cookie', cookie);

  const rowsOf = (userId: string, communityId: string) =>
    memberships().find({
      where: { userId, communityId },
      order: { createdAt: 'ASC' },
    });

  /** İki sorusu olan topluluk. */
  async function communityWithQuestions() {
    const questions = [
      { id: randomUUID(), text: 'Neden katılmak istiyorsun?' },
      { id: randomUUID(), text: 'Hangi bölümdesin?' },
    ];
    const community = await createCommunity(ds(), {
      applicationQuestions: questions,
    });
    return { community, questions };
  }

  beforeAll(async () => {
    testApp = await createTestApp();
    await truncateAllTables(ds());
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  describe('oturum', () => {
    it.each([
      ['post', '/api/v1/communities/herhangi/applications'],
      ['delete', '/api/v1/communities/herhangi/applications/mine'],
      ['delete', '/api/v1/communities/herhangi/membership'],
      ['get', '/api/v1/me/memberships'],
      ['get', '/api/v1/manage/herhangi/members'],
      ['get', '/api/v1/manage/herhangi/applications'],
    ] as const)('%s %s giriş yapmadan 401 döner', async (method, path) => {
      const response = await http()[method](path).expect(401);

      expect(response.body).toMatchObject({ code: 'UNAUTHENTICATED' });
    });
  });

  describe('POST /communities/:slug/applications', () => {
    it('başvuru açar; yanıt viewer biçimindedir', async () => {
      const { user, cookie } = await signedIn();
      const community = await createCommunity(ds());

      const response = await apply(cookie, community.slug).expect(201);

      const [row] = await rowsOf(user.id, community.id);
      expect(response.body).toEqual({
        membershipStatus: 'PENDING',
        role: null,
        appliedAt: row.createdAt.toISOString(),
      });
      expect(row).toMatchObject({
        status: MembershipStatus.Pending,
        role: MembershipRole.Member,
        applicationAnswers: [],
        decidedAt: null,
        decidedById: null,
      });
    });

    it('e-postası doğrulanmamış kullanıcı başvuramaz: 403 EMAIL_NOT_VERIFIED, satır oluşmaz (#38)', async () => {
      const { user, cookie } = await signedIn({ emailVerifiedAt: null });
      const community = await createCommunity(ds());

      const response = await apply(cookie, community.slug).expect(403);

      expect(response.body).toEqual({
        statusCode: 403,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Başvurmak için önce e-posta adresini doğrula.',
      });
      expect(await rowsOf(user.id, community.id)).toEqual([]);
    });

    it('olmayan topluluk ile pasif topluluk aynı 404 yanıtını verir', async () => {
      const { cookie } = await signedIn();
      const inactive = await createCommunity(ds(), { isActive: false });

      const unknown = await apply(cookie, 'boyle-bir-topluluk-yok').expect(404);
      const passive = await apply(cookie, inactive.slug).expect(404);

      expect(unknown.body).toMatchObject({ code: 'NOT_FOUND' });
      expect(passive.body).toEqual(unknown.body);
    });

    it('biçimi bozuk topluluk adresi 500 değil 404 döner', async () => {
      const { cookie } = await signedIn();

      for (const slug of ['a%00b', 'Buyuk-Harf', 'bosluk%20var', '-tire-']) {
        await apply(cookie, slug).expect(404);
        await withdraw(cookie, slug).expect(404);
        await leave(cookie, slug).expect(404);
      }
    });

    it('cevap listesi yerine null ya da başka türde değer 400 döner', async () => {
      const { user, cookie } = await signedIn();
      const community = await createCommunity(ds());

      for (const answers of [null, 'cevap', {}, [null], ['cevap']]) {
        const response = await apply(cookie, community.slug, {
          answers,
        }).expect(400);
        expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' });
      }

      expect(await rowsOf(user.id, community.id)).toEqual([]);
    });

    it('bekleyen başvurusu olan tekrar başvuramaz: 409 MEMBERSHIP_ALREADY_PENDING', async () => {
      const { user, cookie } = await signedIn();
      const community = await createCommunity(ds());
      await apply(cookie, community.slug).expect(201);

      const response = await apply(cookie, community.slug).expect(409);

      expect(response.body).toEqual({
        statusCode: 409,
        code: 'MEMBERSHIP_ALREADY_PENDING',
        message: 'Bu topluluğa zaten bekleyen bir başvurun var.',
      });
      expect(await rowsOf(user.id, community.id)).toHaveLength(1);
    });

    it('üye olan başvuramaz: 409 MEMBERSHIP_ALREADY_MEMBER', async () => {
      const { user, cookie } = await signedIn();
      const community = await createCommunity(ds());
      await createMembership(ds(), community.id, user.id);

      const response = await apply(cookie, community.slug).expect(409);

      expect(response.body).toMatchObject({
        code: 'MEMBERSHIP_ALREADY_MEMBER',
      });
      expect(await rowsOf(user.id, community.id)).toHaveLength(1);
    });

    it('reddedilen kullanıcı tekrar başvurabilir: yeni satır açılır, eskisi kalır (#39)', async () => {
      const { user, cookie } = await signedIn();
      const community = await createCommunity(ds());
      const rejected = await createMembership(ds(), community.id, user.id, {
        status: MembershipStatus.Rejected,
      });

      await apply(cookie, community.slug).expect(201);

      const rows = await rowsOf(user.id, community.id);
      expect(rows.map((row) => row.status)).toEqual(['REJECTED', 'PENDING']);
      expect(rows[0].id).toBe(rejected.id);
    });

    it('ayrılan kullanıcı tekrar başvurabilir', async () => {
      const { user, cookie } = await signedIn();
      const community = await createCommunity(ds());
      await createMembership(ds(), community.id, user.id, {
        status: MembershipStatus.Left,
      });

      await apply(cookie, community.slug).expect(201);

      const rows = await rowsOf(user.id, community.id);
      expect(rows.map((row) => row.status)).toEqual(['LEFT', 'PENDING']);
    });

    it('aynı anda gelen iki başvurudan yalnızca biri açılır', async () => {
      const { user, cookie } = await signedIn();
      const community = await createCommunity(ds());

      const responses = await Promise.all([
        apply(cookie, community.slug),
        apply(cookie, community.slug),
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([
        201, 409,
      ]);
      const conflict = responses.find((response) => response.status === 409);
      expect(conflict?.body).toMatchObject({
        code: 'MEMBERSHIP_ALREADY_PENDING',
      });
      expect(await rowsOf(user.id, community.id)).toHaveLength(1);
    });

    it('gövdede başka bir kullanıcı kimliği kabul edilmez; başvuran oturumdaki kişidir', async () => {
      const { user, cookie } = await signedIn();
      const someoneElse = await createUser(ds());
      const community = await createCommunity(ds());

      await apply(cookie, community.slug, { userId: someoneElse.id }).expect(
        400,
      );
      await apply(cookie, community.slug, {}).expect(201);

      expect(await rowsOf(someoneElse.id, community.id)).toEqual([]);
      expect(await rowsOf(user.id, community.id)).toHaveLength(1);
    });

    describe('başvuru soruları', () => {
      it('cevapları, sorunun o anki metniyle ve soru sırasıyla saklar', async () => {
        const { user, cookie } = await signedIn();
        const { community, questions } = await communityWithQuestions();

        await apply(cookie, community.slug, {
          answers: [
            { questionId: questions[1].id, answer: '  Bilgisayar  ' },
            { questionId: questions[0].id, answer: 'Proje yapmak için.' },
          ],
        }).expect(201);

        const [row] = await rowsOf(user.id, community.id);
        expect(row.applicationAnswers).toEqual([
          {
            questionId: questions[0].id,
            question: 'Neden katılmak istiyorsun?',
            answer: 'Proje yapmak için.',
          },
          {
            questionId: questions[1].id,
            question: 'Hangi bölümdesin?',
            answer: 'Bilgisayar',
          },
        ]);
      });

      it('eksik, fazla, yinelenen ya da başka topluluğa ait cevap 400 döner, satır oluşmaz (#41)', async () => {
        const { user, cookie } = await signedIn();
        const { community, questions } = await communityWithQuestions();
        const other = await communityWithQuestions();
        const [first, second] = questions;
        const answer = (questionId: string) => ({
          questionId,
          answer: 'Cevap',
        });

        const invalidBodies = [
          undefined,
          { answers: null },
          { answers: [] },
          { answers: [answer(first.id)] },
          { answers: [answer(first.id), answer(first.id)] },
          { answers: [answer(first.id), answer(other.questions[0].id)] },
          {
            answers: [
              answer(first.id),
              answer(second.id),
              answer(randomUUID()),
            ],
          },
        ];
        for (const body of invalidBodies) {
          const response = await apply(cookie, community.slug, body).expect(
            400,
          );
          expect(response.body).toMatchObject({
            code: 'VALIDATION_ERROR',
            details: [{ field: 'answers' }],
          });
        }

        expect(await rowsOf(user.id, community.id)).toEqual([]);
      });

      it('boş, 1000 karakterden uzun ya da kimliği bozuk cevap 400 döner', async () => {
        const { user, cookie } = await signedIn();
        const { community, questions } = await communityWithQuestions();
        const withFirst = (first: object) => ({
          answers: [first, { questionId: questions[1].id, answer: 'Tamam' }],
        });

        const empty = await apply(
          cookie,
          community.slug,
          withFirst({ questionId: questions[0].id, answer: '   ' }),
        ).expect(400);
        await apply(
          cookie,
          community.slug,
          withFirst({ questionId: questions[0].id, answer: 'a'.repeat(1001) }),
        ).expect(400);
        await apply(
          cookie,
          community.slug,
          withFirst({ questionId: 'kimlik-degil', answer: 'Cevap' }),
        ).expect(400);

        expect(empty.body).toMatchObject({
          code: 'VALIDATION_ERROR',
          details: [
            { field: 'answers.0.answer', message: 'Bu soruyu cevapla.' },
          ],
        });
        expect(await rowsOf(user.id, community.id)).toEqual([]);
      });

      it('tam 1000 karakterlik ve çok satırlı cevabı kabul eder', async () => {
        const { user, cookie } = await signedIn();
        const { community, questions } = await communityWithQuestions();
        const long = 'a'.repeat(1000);

        await apply(cookie, community.slug, {
          answers: [
            { questionId: questions[0].id, answer: long },
            {
              questionId: questions[1].id,
              answer: 'Birinci satır\nİkinci satır',
            },
          ],
        }).expect(201);

        const [row] = await rowsOf(user.id, community.id);
        expect(row.applicationAnswers.map((item) => item.answer)).toEqual([
          long,
          'Birinci satır\nİkinci satır',
        ]);
      });

      it('bekleyen başvurusu olan, cevapları eksik gönderse de 409 alır', async () => {
        const { cookie } = await signedIn();
        const { community, questions } = await communityWithQuestions();
        await apply(cookie, community.slug, {
          answers: questions.map((question) => ({
            questionId: question.id,
            answer: 'Cevap',
          })),
        }).expect(201);

        const response = await apply(cookie, community.slug, {
          answers: [],
        }).expect(409);

        expect(response.body).toMatchObject({
          code: 'MEMBERSHIP_ALREADY_PENDING',
        });
      });

      it('sorusu olmayan topluluğa cevap gönderilirse 400 döner', async () => {
        const { cookie } = await signedIn();
        const community = await createCommunity(ds());

        const response = await apply(cookie, community.slug, {
          answers: [{ questionId: randomUUID(), answer: 'Cevap' }],
        }).expect(400);

        expect(response.body).toMatchObject({
          code: 'VALIDATION_ERROR',
          details: [
            {
              field: 'answers',
              message: 'Bu topluluk başvuruda soru sormuyor.',
            },
          ],
        });
      });
    });
  });

  describe('DELETE /communities/:slug/applications/mine', () => {
    it('bekleyen başvuruyu cevaplarıyla birlikte siler; kullanıcı yeniden başvurabilir', async () => {
      const { user, cookie } = await signedIn();
      const { community, questions } = await communityWithQuestions();
      const body = {
        answers: questions.map((question) => ({
          questionId: question.id,
          answer: 'Kişisel cevabım',
        })),
      };
      await apply(cookie, community.slug, body).expect(201);

      const response = await withdraw(cookie, community.slug).expect(204);

      expect(response.body).toEqual({});
      expect(await rowsOf(user.id, community.id)).toEqual([]);
      await apply(cookie, community.slug, body).expect(201);
    });

    it('başvur, geri çek döngüsü satır biriktirmez', async () => {
      const { user, cookie } = await signedIn();
      const community = await createCommunity(ds());

      for (let i = 0; i < 3; i++) {
        await apply(cookie, community.slug).expect(201);
        await withdraw(cookie, community.slug).expect(204);
      }

      expect(await rowsOf(user.id, community.id)).toEqual([]);
    });

    it('reddedilmiş başvuru geri çekilemez ve silinmez', async () => {
      const { user, cookie } = await signedIn();
      const community = await createCommunity(ds());
      await createMembership(ds(), community.id, user.id, {
        status: MembershipStatus.Rejected,
      });

      await withdraw(cookie, community.slug).expect(404);

      expect((await rowsOf(user.id, community.id))[0].status).toBe('REJECTED');
    });

    it('bekleyen başvuru yoksa 404 döner', async () => {
      const { cookie } = await signedIn();
      const community = await createCommunity(ds());

      await withdraw(cookie, community.slug).expect(404);
      await withdraw(cookie, 'boyle-bir-topluluk-yok').expect(404);
    });

    it('onaylı üyelik bu uçla düşürülemez: 404, üyelik sürer', async () => {
      const { user, cookie } = await signedIn();
      const community = await createCommunity(ds());
      await createMembership(ds(), community.id, user.id);

      await withdraw(cookie, community.slug).expect(404);

      expect((await rowsOf(user.id, community.id))[0].status).toBe('APPROVED');
    });

    it('yalnızca kendi başvurusunu geri çeker', async () => {
      const first = await signedIn();
      const second = await signedIn();
      const community = await createCommunity(ds());
      await apply(first.cookie, community.slug).expect(201);
      await apply(second.cookie, community.slug).expect(201);

      await withdraw(first.cookie, community.slug).expect(204);

      expect((await rowsOf(second.user.id, community.id))[0].status).toBe(
        'PENDING',
      );
    });
  });

  describe('DELETE /communities/:slug/membership', () => {
    const adminRows = (membershipId: string) =>
      ds().getRepository(AdminPermission).findBy({ membershipId });

    it('üye ayrılır: satır LEFT olur', async () => {
      const { user, cookie } = await signedIn();
      const community = await createCommunity(ds());
      await createMembership(ds(), community.id, user.id);

      await leave(cookie, community.slug).expect(204);

      expect((await rowsOf(user.id, community.id))[0].status).toBe('LEFT');
    });

    it('üye olmayan ya da başvurusu bekleyen için 404 döner', async () => {
      const stranger = await signedIn();
      const applicant = await signedIn();
      const community = await createCommunity(ds());
      await apply(applicant.cookie, community.slug).expect(201);

      await leave(stranger.cookie, community.slug).expect(404);
      await leave(applicant.cookie, community.slug).expect(404);
      await leave(stranger.cookie, 'boyle-bir-topluluk-yok').expect(404);

      expect((await rowsOf(applicant.user.id, community.id))[0].status).toBe(
        'PENDING',
      );
    });

    it('yönetici ayrılınca rolü ve izinleri düşer, paneli artık açamaz', async () => {
      const leaving = await signedIn();
      const staying = await signedIn();
      const community = await createCommunity(ds());
      const membership = await createAdmin(ds(), community.id, leaving.user.id);
      await createAdmin(ds(), community.id, staying.user.id);

      await leave(leaving.cookie, community.slug).expect(204);

      const [row] = await rowsOf(leaving.user.id, community.id);
      expect(row).toMatchObject({ status: 'LEFT', role: 'MEMBER' });
      expect(await adminRows(membership.id)).toEqual([]);
      await http()
        .get(`/api/v1/manage/${community.slug}/members`)
        .set('Cookie', leaving.cookie)
        .expect(404);
    });

    it('topluluğun tek yöneticisi ayrılamaz: 409 LAST_ADMIN_CANNOT_LEAVE (#32)', async () => {
      const { user, cookie } = await signedIn();
      const community = await createCommunity(ds());
      const membership = await createAdmin(ds(), community.id, user.id);
      const member = await createUser(ds());
      await createMembership(ds(), community.id, member.id);

      const response = await leave(cookie, community.slug).expect(409);

      expect(response.body).toMatchObject({ code: 'LAST_ADMIN_CANNOT_LEAVE' });
      expect((await rowsOf(user.id, community.id))[0]).toMatchObject({
        status: 'APPROVED',
        role: 'ADMIN',
      });
      expect(await adminRows(membership.id)).toHaveLength(5);
    });

    it('ADMINS iznine sahip son yönetici ayrılamaz: 409 LAST_ADMIN_MANAGER (#47)', async () => {
      const manager = await signedIn();
      const helper = await signedIn();
      const community = await createCommunity(ds());
      const membership = await createAdmin(ds(), community.id, manager.user.id);
      await createAdmin(ds(), community.id, helper.user.id, [
        CommunityPermission.Events,
      ]);

      const response = await leave(manager.cookie, community.slug).expect(409);

      expect(response.body).toMatchObject({ code: 'LAST_ADMIN_MANAGER' });
      expect((await rowsOf(manager.user.id, community.id))[0]).toMatchObject({
        status: 'APPROVED',
        role: 'ADMIN',
      });
      expect(await adminRows(membership.id)).toHaveLength(5);
    });

    it('ADMINS izni olmayan yönetici, başka yönetici varken ayrılabilir', async () => {
      const manager = await signedIn();
      const helper = await signedIn();
      const community = await createCommunity(ds());
      await createAdmin(ds(), community.id, manager.user.id);
      await createAdmin(ds(), community.id, helper.user.id, [
        CommunityPermission.Events,
      ]);

      await leave(helper.cookie, community.slug).expect(204);
    });

    it('ADMINS izni başka bir yöneticide de varsa ayrılabilir', async () => {
      const first = await signedIn();
      const second = await signedIn();
      const community = await createCommunity(ds());
      await createAdmin(ds(), community.id, first.user.id);
      await createAdmin(ds(), community.id, second.user.id, [
        CommunityPermission.Admins,
      ]);

      await leave(first.cookie, community.slug).expect(204);
    });

    it('son iki yönetici aynı anda ayrılmak isterse yalnızca biri ayrılır', async () => {
      const first = await signedIn();
      const second = await signedIn();
      const community = await createCommunity(ds());
      await createAdmin(ds(), community.id, first.user.id);
      await createAdmin(ds(), community.id, second.user.id);

      const responses = await Promise.all([
        leave(first.cookie, community.slug),
        leave(second.cookie, community.slug),
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([
        204, 409,
      ]);
      const remaining = await memberships().countBy({
        communityId: community.id,
        status: MembershipStatus.Approved,
        role: MembershipRole.Admin,
      });
      expect(remaining).toBe(1);
    });

    describe('kilit', () => {
      // Kilit beklenirse istek sonsuza dek asılı kalmasın: 3 saniyede hata versin.
      const leaveSoon = (cookie: string, slug: string) =>
        leave(cookie, slug).timeout(3000);

      /** Topluluk satırını verilen türde kilitleyip `run` bitene kadar tutar. */
      async function whileCommunityLocked(
        communityId: string,
        lock: 'FOR UPDATE' | 'FOR KEY SHARE',
        run: () => Promise<void>,
      ) {
        const runner = ds().createQueryRunner();
        await runner.startTransaction();
        try {
          await runner.query(
            `SELECT 1 FROM communities WHERE id = $1 ${lock}`,
            [communityId],
          );
          await run();
        } finally {
          await runner.rollbackTransaction();
          await runner.release();
        }
      }

      it('sıradan üyenin ayrılması topluluk satırını kilitlemez', async () => {
        const { user, cookie } = await signedIn();
        const community = await createCommunity(ds());
        await createMembership(ds(), community.id, user.id);

        // Satır başka bir işlemde kilitliyken bile üye beklemeden ayrılır.
        await whileCommunityLocked(community.id, 'FOR UPDATE', async () => {
          await leaveSoon(cookie, community.slug).expect(204);
        });

        expect((await rowsOf(user.id, community.id))[0].status).toBe('LEFT');
      });

      it('üye olmayan kişinin isteği de kilit beklemeden 404 döner', async () => {
        const { cookie } = await signedIn();
        const community = await createCommunity(ds());

        await whileCommunityLocked(community.id, 'FOR UPDATE', async () => {
          await leaveSoon(cookie, community.slug).expect(404);
        });
      });

      it('yöneticinin ayrılması, topluluğa o sırada yazılan satırların yabancı anahtar kilidini beklemez', async () => {
        const leaving = await signedIn();
        const staying = await signedIn();
        const community = await createCommunity(ds());
        await createAdmin(ds(), community.id, leaving.user.id);
        await createAdmin(ds(), community.id, staying.user.id);

        // Başvuru ya da etkinlik INSERT'i topluluk satırına FOR KEY SHARE kilidi koyar.
        await whileCommunityLocked(community.id, 'FOR KEY SHARE', async () => {
          await leaveSoon(leaving.cookie, community.slug).expect(204);
        });
      });
    });

    it('başka topluluktaki yöneticilik bu topluluktan ayrılmayı etkilemez', async () => {
      const { user, cookie } = await signedIn();
      const managed = await createCommunity(ds());
      const joined = await createCommunity(ds());
      await createAdmin(ds(), managed.id, user.id);
      await createMembership(ds(), joined.id, user.id);

      await leave(cookie, joined.slug).expect(204);

      expect((await rowsOf(user.id, managed.id))[0]).toMatchObject({
        status: 'APPROVED',
        role: 'ADMIN',
      });
    });
  });

  describe('GET /me/memberships', () => {
    it('bekleyen, onaylı ve reddedilen durumları en yeni önce döner; ayrıldıkları yer almaz', async () => {
      const { user, cookie } = await signedIn();
      const now = Date.now();
      const at = (minutesAgo: number) => new Date(now - minutesAgo * 60_000);
      const pending = await createCommunity(ds(), { name: 'Bekleyen' });
      const member = await createCommunity(ds(), {
        name: 'Üye',
        brandColor: 'mint',
      });
      const managed = await createCommunity(ds(), { name: 'Yönetilen' });
      const rejected = await createCommunity(ds(), { name: 'Reddedilen' });
      const left = await createCommunity(ds(), { name: 'Ayrılınan' });
      const someoneElses = await createCommunity(ds(), { name: 'Başkasının' });
      await createMembership(ds(), pending.id, user.id, {
        status: MembershipStatus.Pending,
        createdAt: at(1),
      });
      await createMembership(ds(), member.id, user.id, { createdAt: at(2) });
      await createMembership(ds(), managed.id, user.id, {
        role: MembershipRole.Admin,
        createdAt: at(3),
      });
      await createMembership(ds(), rejected.id, user.id, {
        status: MembershipStatus.Rejected,
        createdAt: at(4),
      });
      await createMembership(ds(), left.id, user.id, {
        status: MembershipStatus.Left,
        createdAt: at(5),
      });
      await createMembership(
        ds(),
        someoneElses.id,
        (await createUser(ds())).id,
      );

      const response = await mine(cookie).expect(200);

      expect(response.body).toEqual({
        items: [
          {
            community: {
              name: 'Bekleyen',
              slug: pending.slug,
              brandColor: pending.brandColor,
              isActive: true,
            },
            status: 'PENDING',
            role: null,
            appliedAt: at(1).toISOString(),
          },
          {
            community: {
              name: 'Üye',
              slug: member.slug,
              brandColor: 'mint',
              isActive: true,
            },
            status: 'APPROVED',
            role: 'MEMBER',
            appliedAt: at(2).toISOString(),
          },
          {
            community: {
              name: 'Yönetilen',
              slug: managed.slug,
              brandColor: managed.brandColor,
              isActive: true,
            },
            status: 'APPROVED',
            role: 'ADMIN',
            appliedAt: at(3).toISOString(),
          },
          {
            community: {
              name: 'Reddedilen',
              slug: rejected.slug,
              brandColor: rejected.brandColor,
              isActive: true,
            },
            status: 'REJECTED',
            role: null,
            appliedAt: at(4).toISOString(),
          },
        ],
        meta: { page: 1, limit: 20, total: 4 },
      });
    });

    it('topluluk başına tek satır döner: reddedilip yeniden başvuran PENDING görünür', async () => {
      const { user, cookie } = await signedIn();
      const community = await createCommunity(ds());
      await createMembership(ds(), community.id, user.id, {
        status: MembershipStatus.Rejected,
        createdAt: new Date(Date.now() - 60_000),
      });
      await apply(cookie, community.slug).expect(201);

      const response = await mine(cookie).expect(200);

      expect(response.body).toMatchObject({
        items: [{ status: 'PENDING' }],
        meta: { total: 1 },
      });
    });

    it('başvurusunu geri çeken ve sonradan ayrılan kullanıcının listesi boşalır', async () => {
      const { user, cookie } = await signedIn();
      const applied = await createCommunity(ds());
      const joined = await createCommunity(ds());
      await apply(cookie, applied.slug).expect(201);
      await createMembership(ds(), joined.id, user.id);

      await withdraw(cookie, applied.slug).expect(204);
      await leave(cookie, joined.slug).expect(204);

      expect((await mine(cookie).expect(200)).body).toEqual({
        items: [],
        meta: { page: 1, limit: 20, total: 0 },
      });
    });

    it('pasif topluluktaki üyelik de listelenir; isActive ile ayırt edilir', async () => {
      const { user, cookie } = await signedIn();
      const inactive = await createCommunity(ds(), { isActive: false });
      await createMembership(ds(), inactive.id, user.id);

      const response = await mine(cookie).expect(200);

      expect(response.body).toMatchObject({
        items: [
          {
            community: { slug: inactive.slug, isActive: false },
            status: 'APPROVED',
          },
        ],
        meta: { total: 1 },
      });
    });

    it('reddedilip yeniden başvuran ve başvurusunu geri çeken kullanıcı yine REJECTED görür', async () => {
      const { user, cookie } = await signedIn();
      const community = await createCommunity(ds());
      const rejected = await createMembership(ds(), community.id, user.id, {
        status: MembershipStatus.Rejected,
        createdAt: new Date(Date.now() - 60_000),
      });
      await apply(cookie, community.slug).expect(201);

      await withdraw(cookie, community.slug).expect(204);

      const rejectedState = {
        membershipStatus: 'REJECTED',
        role: null,
        appliedAt: rejected.createdAt.toISOString(),
      };
      const page = await http()
        .get(`/api/v1/communities/${community.slug}`)
        .set('Cookie', cookie)
        .expect(200);
      expect((page.body as { viewer: unknown }).viewer).toEqual(rejectedState);
      expect((await mine(cookie).expect(200)).body).toMatchObject({
        items: [
          { status: 'REJECTED', appliedAt: rejected.createdAt.toISOString() },
        ],
        meta: { total: 1 },
      });
      // Reddedilmiş olmak yeniden başvurmaya engel değildir (karar 3).
      await apply(cookie, community.slug).expect(201);
    });

    it('sayfalanır', async () => {
      const { user, cookie } = await signedIn();
      for (let i = 0; i < 3; i++) {
        const community = await createCommunity(ds());
        await createMembership(ds(), community.id, user.id);
      }

      const response = await mine(cookie, '?page=2&limit=2').expect(200);

      expect(response.body).toMatchObject({
        meta: { page: 2, limit: 2, total: 3 },
      });
      expect((response.body as { items: unknown[] }).items).toHaveLength(1);
    });
  });

  describe('MembershipsService (plan 8.2 sözleşmesi)', () => {
    const service = () => testApp.app.get(MembershipsService);

    it('isApprovedMember yalnızca onaylı üyelikte true döner (yönetici de üyedir)', async () => {
      const community = await createCommunity(ds());
      const statusOf = async (overrides: Partial<Membership> | null) => {
        const user = await createUser(ds());
        if (overrides) {
          await createMembership(ds(), community.id, user.id, overrides);
        }
        return service().isApprovedMember(user.id, community.id);
      };

      expect(await statusOf({})).toBe(true);
      expect(await statusOf({ role: MembershipRole.Admin })).toBe(true);
      expect(await statusOf({ status: MembershipStatus.Pending })).toBe(false);
      expect(await statusOf({ status: MembershipStatus.Rejected })).toBe(false);
      expect(await statusOf({ status: MembershipStatus.Left })).toBe(false);
      expect(await statusOf(null)).toBe(false);
    });

    it('isApprovedMember başka topluluktaki üyeliği saymaz', async () => {
      const user = await createUser(ds());
      const joined = await createCommunity(ds());
      const other = await createCommunity(ds());
      await createMembership(ds(), joined.id, user.id);

      expect(await service().isApprovedMember(user.id, other.id)).toBe(false);
    });

    it('getViewerState her durumu plan 14.1 biçiminde verir', async () => {
      const community = await createCommunity(ds());
      const stateOf = async (overrides: Partial<Membership> | null) => {
        const user = await createUser(ds());
        const membership = overrides
          ? await createMembership(ds(), community.id, user.id, overrides)
          : null;
        return {
          state: await service().getViewerState(user.id, community.id),
          appliedAt: membership?.createdAt ?? null,
        };
      };

      const pending = await stateOf({ status: MembershipStatus.Pending });
      const member = await stateOf({});
      const admin = await stateOf({ role: MembershipRole.Admin });
      const rejected = await stateOf({ status: MembershipStatus.Rejected });
      const left = await stateOf({ status: MembershipStatus.Left });
      const none = await stateOf(null);

      expect(pending.state).toEqual({
        membershipStatus: 'PENDING',
        role: null,
        appliedAt: pending.appliedAt,
      });
      expect(member.state).toEqual({
        membershipStatus: 'APPROVED',
        role: 'MEMBER',
        appliedAt: member.appliedAt,
      });
      expect(admin.state).toMatchObject({
        membershipStatus: 'APPROVED',
        role: 'ADMIN',
      });
      expect(rejected.state).toEqual({
        membershipStatus: 'REJECTED',
        role: null,
        appliedAt: rejected.appliedAt,
      });
      const NONE = { membershipStatus: 'NONE', role: null, appliedAt: null };
      expect(left.state).toEqual(NONE);
      expect(none.state).toEqual(NONE);
      expect(await service().getViewerState(null, community.id)).toEqual(NONE);
    });

    it('getViewerState en son satıra bakar', async () => {
      const user = await createUser(ds());
      const community = await createCommunity(ds());
      await createMembership(ds(), community.id, user.id, {
        status: MembershipStatus.Rejected,
        createdAt: new Date(Date.now() - 120_000),
      });
      await createMembership(ds(), community.id, user.id, {
        status: MembershipStatus.Left,
        createdAt: new Date(Date.now() - 60_000),
      });

      expect(
        await service().getViewerState(user.id, community.id),
      ).toMatchObject({ membershipStatus: 'NONE' });

      await createMembership(ds(), community.id, user.id, {
        status: MembershipStatus.Pending,
      });
      expect(
        await service().getViewerState(user.id, community.id),
      ).toMatchObject({ membershipStatus: 'PENDING' });
    });

    it('getViewerStates istenen her topluluk için tek çağrıda durum döner', async () => {
      const user = await createUser(ds());
      const other = await createUser(ds());
      const joined = await createCommunity(ds());
      const applied = await createCommunity(ds());
      const untouched = await createCommunity(ds());
      const notAsked = await createCommunity(ds());
      await createMembership(ds(), joined.id, user.id);
      await createMembership(ds(), applied.id, user.id, {
        status: MembershipStatus.Pending,
      });
      await createMembership(ds(), notAsked.id, user.id);
      await createMembership(ds(), untouched.id, other.id);

      const states = await service().getViewerStates(user.id, [
        joined.id,
        applied.id,
        untouched.id,
      ]);

      expect([...states.keys()].sort()).toEqual(
        [joined.id, applied.id, untouched.id].sort(),
      );
      expect(states.get(joined.id)?.membershipStatus).toBe('APPROVED');
      expect(states.get(applied.id)?.membershipStatus).toBe('PENDING');
      expect(states.get(untouched.id)?.membershipStatus).toBe('NONE');
    });

    it('getViewerStates oturum yokken ve boş listede sorgu atmadan döner', async () => {
      const community = await createCommunity(ds());

      const anonymous = await service().getViewerStates(null, [community.id]);
      const empty = await service().getViewerStates(randomUUID(), []);

      expect(anonymous.get(community.id)).toEqual({
        membershipStatus: 'NONE',
        role: null,
        appliedAt: null,
      });
      expect(empty.size).toBe(0);
    });
  });

  describe('Yönetim: üyeler ve başvurular', () => {
    let community: Community;
    let otherCommunity: Community;
    let admin: { user: User; cookie: string };

    const manage = (cookie: string, path: string, slug = community.slug) =>
      http().get(`/api/v1/manage/${slug}/${path}`).set('Cookie', cookie);

    beforeAll(async () => {
      community = await createCommunity(ds());
      otherCommunity = await createCommunity(ds());
      admin = await signedIn({ fullName: 'Yönetici Yılmaz' });
      await createAdmin(ds(), community.id, admin.user.id, [
        CommunityPermission.Members,
      ]);
    });

    describe('GET /manage/:communitySlug/members', () => {
      it('onaylı üyeleri ada göre döner; e-posta ve telefon yanıtta yoktur', async () => {
        const decidedAt = new Date('2026-11-01T10:00:00Z');
        const zeynep = await createUser(ds(), {
          fullName: 'Zeynep Kaya',
          phone: '0555 000 00 00',
        });
        const ali = await createUser(ds(), { fullName: 'Ali Demir' });
        const zeynepRow = await createMembership(ds(), community.id, zeynep.id);
        const aliRow = await createMembership(ds(), community.id, ali.id, {
          decidedAt,
        });
        for (const status of [
          MembershipStatus.Pending,
          MembershipStatus.Rejected,
          MembershipStatus.Left,
        ]) {
          const user = await createUser(ds());
          await createMembership(ds(), community.id, user.id, { status });
        }
        const outsider = await createUser(ds());
        await createMembership(ds(), otherCommunity.id, outsider.id);

        const response = await manage(admin.cookie, 'members').expect(200);

        const adminRow = (await rowsOf(admin.user.id, community.id))[0];
        expect(response.body).toEqual({
          items: [
            {
              id: aliRow.id,
              fullName: 'Ali Demir',
              role: 'MEMBER',
              joinedAt: decidedAt.toISOString(),
            },
            {
              id: adminRow.id,
              fullName: 'Yönetici Yılmaz',
              role: 'ADMIN',
              joinedAt: adminRow.createdAt.toISOString(),
            },
            {
              id: zeynepRow.id,
              fullName: 'Zeynep Kaya',
              role: 'MEMBER',
              joinedAt: zeynepRow.createdAt.toISOString(),
            },
          ],
          meta: { page: 1, limit: 20, total: 3 },
          // Ali geçmiş bir ayda, diğer ikisi testin çalıştığı ayda katıldı.
          counts: { members: 3, admins: 1, joinedThisMonth: 2 },
        });
        expect(JSON.stringify(response.body)).not.toContain('@example.com');
        expect(JSON.stringify(response.body)).not.toContain('0555');
      });

      it('adları Türkçe alfabeye göre sıralar', async () => {
        const target = await createCommunity(ds());
        const targetAdmin = await signedIn({ fullName: 'Ilgın' });
        await createAdmin(ds(), target.id, targetAdmin.user.id);
        for (const fullName of [
          'Zeynep',
          'Şule',
          'Selin',
          'Üzeyir',
          'Yusuf',
          'İpek',
          'Çağla',
          'Can',
          'Ömer',
          'Okan',
        ]) {
          const user = await createUser(ds(), { fullName });
          await createMembership(ds(), target.id, user.id);
        }

        const response = await manage(
          targetAdmin.cookie,
          'members',
          target.slug,
        ).expect(200);

        const names = (
          response.body as { items: { fullName: string }[] }
        ).items.map((item) => item.fullName);
        expect(names).toEqual([
          'Can',
          'Çağla',
          'Ilgın',
          'İpek',
          'Okan',
          'Ömer',
          'Selin',
          'Şule',
          'Üzeyir',
          'Yusuf',
          'Zeynep',
        ]);
      });

      it('sayfalanır; sayfalar arasında üye yinelenmez ya da atlanmaz', async () => {
        const target = await createCommunity(ds());
        const targetAdmin = await signedIn({ fullName: 'A Yönetici' });
        await createAdmin(ds(), target.id, targetAdmin.user.id);
        for (const fullName of ['B Üye', 'C Üye', 'D Üye', 'E Üye']) {
          const user = await createUser(ds(), { fullName });
          await createMembership(ds(), target.id, user.id);
        }
        const pageOf = async (page: number) =>
          (
            await manage(
              targetAdmin.cookie,
              `members?page=${page}&limit=2`,
              target.slug,
            ).expect(200)
          ).body as { items: { fullName: string }[]; meta: unknown };

        const pages = [await pageOf(1), await pageOf(2), await pageOf(3)];

        expect(pages[0].meta).toEqual({ page: 1, limit: 2, total: 5 });
        expect(
          pages.flatMap((page) => page.items.map((item) => item.fullName)),
        ).toEqual(['A Yönetici', 'B Üye', 'C Üye', 'D Üye', 'E Üye']);
      });

      describe('arama, süzgeç, sıralama ve sayılar', () => {
        /** Adları verilen üyeleri olan yeni bir topluluk; yöneticisinin adı "Yönetici". */
        async function communityOf(
          members: { fullName: string; decidedAt?: Date }[],
        ) {
          const target = await createCommunity(ds());
          const targetAdmin = await signedIn({ fullName: 'Yönetici' });
          await createAdmin(ds(), target.id, targetAdmin.user.id);
          for (const { fullName, decidedAt } of members) {
            const user = await createUser(ds(), { fullName });
            await createMembership(ds(), target.id, user.id, { decidedAt });
          }
          const list = async (query = '') =>
            (
              await manage(
                targetAdmin.cookie,
                `members${query}`,
                target.slug,
              ).expect(200)
            ).body as MemberListResponse;
          const names = async (query: Record<string, string>) =>
            (await list(`?${new URLSearchParams(query)}`)).items.map(
              (item) => item.fullName,
            );
          return { target, targetAdmin, list, names };
        }

        it('ada göre arar; büyük/küçük harf, Türkçe karakter ve boşluk fark etmez', async () => {
          const { names } = await communityOf([
            { fullName: 'Işıl Çağlar' },
            { fullName: 'İpek  Gün' },
            { fullName: 'Kâmil Öztürk' },
            { fullName: 'Şule Işık'.normalize('NFD') },
          ]);

          for (const q of ['IŞIL', 'ışıl', 'isil', ' Işıl ']) {
            expect(await names({ q })).toEqual(['Işıl Çağlar']);
          }
          for (const q of ['İPEK', 'ipek gün', 'IPEK  GUN']) {
            expect(await names({ q })).toEqual(['İpek  Gün']);
          }
          expect(await names({ q: 'kamil' })).toEqual(['Kâmil Öztürk']);
          expect(await names({ q: 'ÖZTÜRK' })).toEqual(['Kâmil Öztürk']);
          expect(await names({ q: 'şule' })).toHaveLength(1);
          // Boş arama süzmez.
          expect(await names({ q: '  ' })).toHaveLength(5);
        });

        it('veritabanındaki normalizasyon normalizeSearch() ile aynı sonucu verir', async () => {
          for (const text of [
            'ISPARTA ısparta İSTANBUL istanbul',
            'ŞĞÜÖÇIİ şğüöçıi ÂÎÛ âîû',
            '  Kordon   Doğa \t Yürüyüşleri  ',
            'Çiğdem Şen'.normalize('NFD'),
            "O'Neil-Ağa 2. Ñandú",
          ]) {
            const [row] = await ds().query<{ value: string }[]>(
              `SELECT ${normalizeSearchSql('$1::text')} AS value`,
              [text],
            );
            expect(row.value).toBe(normalizeSearch(text));
          }
        });

        it('% _ ve \\ düz karakter olarak, SQL parçası metin olarak aranır', async () => {
          const { names } = await communityOf([
            { fullName: 'Yüzde 100% Emin' },
            { fullName: 'Alt_Çizgi' },
          ]);

          expect(await names({ q: '%' })).toEqual(['Yüzde 100% Emin']);
          expect(await names({ q: '_' })).toEqual(['Alt_Çizgi']);
          expect(await names({ q: '\\' })).toEqual([]);
          expect(await names({ q: "' OR 1=1 --" })).toEqual([]);
        });

        it('arama toplamı daraltır, sayıları değiştirmez; sayfalanır', async () => {
          const { list } = await communityOf([
            { fullName: 'Ali Bir' },
            { fullName: 'Ali İki' },
            { fullName: 'Ali Üç' },
            { fullName: 'Veli' },
          ]);

          const second = await list('?q=ali&limit=2&page=2');

          expect(second.items.map((item) => item.fullName)).toEqual(['Ali Üç']);
          expect(second.meta).toEqual({ page: 2, limit: 2, total: 3 });
          expect(second.counts).toEqual({
            members: 5,
            admins: 1,
            joinedThisMonth: 5,
          });
        });

        it('arama başka topluluğun ve onaylanmamış başvurunun kişisini bulmaz', async () => {
          const { target, names } = await communityOf([
            { fullName: 'Ortak Ad Üye' },
          ]);
          await communityOf([{ fullName: 'Ortak Ad Başka' }]);
          const pending = await createUser(ds(), {
            fullName: 'Ortak Ad Bekleyen',
          });
          await createMembership(ds(), target.id, pending.id, {
            status: MembershipStatus.Pending,
          });

          expect(await names({ q: 'ortak ad' })).toEqual(['Ortak Ad Üye']);
        });

        it('rol süzgeci yöneticileri ya da yalnızca sıradan üyeleri döner', async () => {
          const { names } = await communityOf([
            { fullName: 'Ayşe' },
            { fullName: 'Burak' },
          ]);

          expect(await names({ role: 'ADMIN' })).toEqual(['Yönetici']);
          expect(await names({ role: 'MEMBER' })).toEqual(['Ayşe', 'Burak']);
          expect(await names({ role: 'MEMBER', q: 'bur' })).toEqual(['Burak']);
        });

        it('sort=newest en son katılanı önce verir', async () => {
          const { names } = await communityOf([
            { fullName: 'Eski', decidedAt: new Date('2026-01-10T10:00:00Z') },
            { fullName: 'Yeni', decidedAt: new Date('2026-03-10T10:00:00Z') },
            { fullName: 'Orta', decidedAt: new Date('2026-02-10T10:00:00Z') },
          ]);

          // Karar tarihi olmayan yönetici, üyeliğin açıldığı (şimdiki) anla sıralanır.
          expect(await names({ sort: 'newest' })).toEqual([
            'Yönetici',
            'Yeni',
            'Orta',
            'Eski',
          ]);
          expect(await names({ sort: 'newest', limit: '2' })).toEqual([
            'Yönetici',
            'Yeni',
          ]);
        });

        it('bu ay katılan sayısında ay Türkiye saatiyle başlar', async () => {
          // Türkiye yıl boyu UTC+3'tedir.
          const offset = 3 * 60 * 60 * 1000;
          const local = new Date(Date.now() + offset);
          const monthStart =
            Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - offset;
          const { list } = await communityOf([
            { fullName: 'Ay başında', decidedAt: new Date(monthStart) },
            { fullName: 'Bir an önce', decidedAt: new Date(monthStart - 1) },
          ]);

          // Yönetici şimdi eklendi, o da bu aydan.
          expect((await list()).counts).toEqual({
            members: 3,
            admins: 1,
            joinedThisMonth: 2,
          });
        });

        it('boş bırakılan süzgeç ve sıralama gönderilmemiş sayılır', async () => {
          const { names } = await communityOf([
            { fullName: 'Burak' },
            { fullName: 'Ayşe' },
          ]);

          expect(await names({ q: '', role: '', sort: '' })).toEqual([
            'Ayşe',
            'Burak',
            'Yönetici',
          ]);
        });

        it.each([
          ['bilinmeyen rol', 'role=OWNER', 'role'],
          ['bilinmeyen sıralama', 'sort=email', 'sort'],
          ['çok uzun arama', `q=${'a'.repeat(101)}`, 'q'],
          ['tanınmayan parametre', 'email=a', 'email'],
        ])('%s: 400 VALIDATION_ERROR', async (_case, query, field) => {
          const { target, targetAdmin } = await communityOf([]);

          const response = await manage(
            targetAdmin.cookie,
            `members?${query}`,
            target.slug,
          ).expect(400);

          expect(response.body).toMatchObject({
            code: 'VALIDATION_ERROR',
            details: [{ field }],
          });
        });
      });

      it('yalnızca ADMINS izni olan yönetici üye listesini görür, başvuruları göremez', async () => {
        const target = await createCommunity(ds());
        const manager = await signedIn({ fullName: 'Yönetici' });
        await createAdmin(ds(), target.id, manager.user.id, [
          CommunityPermission.Admins,
        ]);
        const member = await createUser(ds(), { fullName: 'Üye' });
        await createMembership(ds(), target.id, member.id);

        const response = await manage(
          manager.cookie,
          'members?role=MEMBER',
          target.slug,
        ).expect(200);
        const { items } = response.body as MemberListResponse;
        expect(items.map((item) => item.fullName)).toEqual(['Üye']);
        expect(Object.keys(items[0]).sort()).toEqual([
          'fullName',
          'id',
          'joinedAt',
          'role',
        ]);

        await manage(manager.cookie, 'applications', target.slug).expect(403);
      });

      it('MEMBERS ve ADMINS izni olmayan yöneticiye 403 döner', async () => {
        const eventsAdmin = await signedIn();
        await createAdmin(ds(), community.id, eventsAdmin.user.id, [
          CommunityPermission.Events,
          CommunityPermission.Announcements,
          CommunityPermission.Community,
        ]);

        const response = await manage(eventsAdmin.cookie, 'members').expect(
          403,
        );

        expect(response.body).toMatchObject({
          code: 'COMMUNITY_PERMISSION_REQUIRED',
        });
      });

      it("A'nın yöneticisi B'nin üyelerini göremez: 404", async () => {
        await manage(admin.cookie, 'members', otherCommunity.slug).expect(404);
      });

      it('sıradan üye üye listesini göremez: 404', async () => {
        const member = await signedIn();
        await createMembership(ds(), community.id, member.user.id);

        await manage(member.cookie, 'members').expect(404);
      });
    });

    describe('GET /manage/:communitySlug/applications', () => {
      it('bekleyen başvuruları en eski önce, başvuranın adı ve cevaplarıyla döner', async () => {
        const { community: target, questions } = await communityWithQuestions();
        const targetAdmin = await signedIn();
        await createAdmin(ds(), target.id, targetAdmin.user.id);
        const first = await signedIn({
          fullName: 'İlk Başvuran',
          phone: '0555 111 11 11',
        });
        const second = await signedIn({ fullName: 'İkinci Başvuran' });
        const answers = (text: string) => ({
          answers: questions.map((question) => ({
            questionId: question.id,
            answer: text,
          })),
        });
        await apply(first.cookie, target.slug, answers('Birinci')).expect(201);
        await apply(second.cookie, target.slug, answers('İkinci')).expect(201);
        const decided = await createUser(ds());
        await createMembership(ds(), target.id, decided.id, {
          status: MembershipStatus.Rejected,
        });

        const response = await manage(
          targetAdmin.cookie,
          'applications',
          target.slug,
        ).expect(200);

        const firstRow = (await rowsOf(first.user.id, target.id))[0];
        const body = response.body as {
          items: Record<string, unknown>[];
          meta: unknown;
        };
        expect(body.meta).toEqual({ page: 1, limit: 20, total: 2 });
        expect(body.items[0]).toEqual({
          id: firstRow.id,
          status: 'PENDING',
          appliedAt: firstRow.createdAt.toISOString(),
          decidedAt: null,
          applicant: { fullName: 'İlk Başvuran' },
          answers: questions.map((question) => ({
            questionId: question.id,
            question: question.text,
            answer: 'Birinci',
          })),
        });
        expect(body.items[1]).toMatchObject({
          applicant: { fullName: 'İkinci Başvuran' },
        });
        expect(JSON.stringify(body)).not.toContain('@example.com');
        expect(JSON.stringify(body)).not.toContain('0555');
      });

      it('topluluk sorularını değiştirse de eski başvuru o günkü soru metniyle döner (#42)', async () => {
        const { community: target, questions } = await communityWithQuestions();
        const targetAdmin = await signedIn();
        await createAdmin(ds(), target.id, targetAdmin.user.id);
        const applicant = await signedIn();
        await apply(applicant.cookie, target.slug, {
          answers: questions.map((question) => ({
            questionId: question.id,
            answer: 'Cevabım',
          })),
        }).expect(201);

        await ds()
          .getRepository(Community)
          .update(
            { id: target.id },
            {
              applicationQuestions: [{ id: randomUUID(), text: 'Yeni soru?' }],
            },
          );

        const response = await manage(
          targetAdmin.cookie,
          'applications',
          target.slug,
        ).expect(200);
        const [item] = (response.body as { items: { answers: unknown }[] })
          .items;
        expect(item.answers).toEqual([
          {
            questionId: questions[0].id,
            question: 'Neden katılmak istiyorsun?',
            answer: 'Cevabım',
          },
          {
            questionId: questions[1].id,
            question: 'Hangi bölümdesin?',
            answer: 'Cevabım',
          },
        ]);
      });

      it('MEMBERS izni olmayan yöneticiye 403 döner, cevaplar dönmez (#43)', async () => {
        const { community: target, questions } = await communityWithQuestions();
        const eventsAdmin = await signedIn();
        await createAdmin(ds(), target.id, eventsAdmin.user.id, [
          CommunityPermission.Events,
        ]);
        const applicant = await signedIn();
        await apply(applicant.cookie, target.slug, {
          answers: questions.map((question) => ({
            questionId: question.id,
            answer: 'Gizli cevap',
          })),
        }).expect(201);

        const response = await manage(
          eventsAdmin.cookie,
          'applications',
          target.slug,
        ).expect(403);

        expect(response.body).toEqual({
          statusCode: 403,
          code: 'COMMUNITY_PERMISSION_REQUIRED',
          message: 'Bu işlem için gereken yönetici iznine sahip değilsin.',
        });
        expect(JSON.stringify(response.body)).not.toContain('Gizli cevap');
      });

      it('duruma göre süzer; geçersiz durum 400 döner', async () => {
        const target = await createCommunity(ds());
        const targetAdmin = await signedIn();
        await createAdmin(ds(), target.id, targetAdmin.user.id);
        const rejected = await createUser(ds(), { fullName: 'Reddedilen' });
        await createMembership(ds(), target.id, rejected.id, {
          status: MembershipStatus.Rejected,
          decidedAt: new Date('2026-12-01T09:00:00Z'),
        });
        const left = await createUser(ds());
        await createMembership(ds(), target.id, left.id, {
          status: MembershipStatus.Left,
        });

        const rejectedList = await manage(
          targetAdmin.cookie,
          'applications?status=REJECTED',
          target.slug,
        ).expect(200);
        const pendingList = await manage(
          targetAdmin.cookie,
          'applications',
          target.slug,
        ).expect(200);

        expect(rejectedList.body).toMatchObject({
          items: [
            {
              status: 'REJECTED',
              decidedAt: '2026-12-01T09:00:00.000Z',
              applicant: { fullName: 'Reddedilen' },
            },
          ],
          meta: { total: 1 },
        });
        expect(pendingList.body).toMatchObject({
          items: [],
          meta: { total: 0 },
        });
        await manage(
          targetAdmin.cookie,
          'applications?status=LEFT',
          target.slug,
        ).expect(400);
      });

      it("A'nın yöneticisi B'nin başvurularını göremez: 404", async () => {
        await manage(admin.cookie, 'applications', otherCommunity.slug).expect(
          404,
        );
      });
    });
  });
});
