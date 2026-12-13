import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { EmailVerificationToken } from '../src/modules/auth/entities/email-verification-token.entity.js';
import { PasswordResetToken } from '../src/modules/auth/entities/password-reset-token.entity.js';
import { Event } from '../src/modules/events/entities/event.entity.js';
import type { BrandColor } from '../src/modules/communities/brand-colors.js';
import { CommunityPermission } from '../src/modules/memberships/community-permission.js';
import { AdminPermission } from '../src/modules/memberships/entities/admin-permission.entity.js';
import { grantAllPermissions } from '../src/modules/memberships/grant-all-permissions.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from '../src/modules/memberships/entities/membership.entity.js';
import {
  EventRegistration,
  RegistrationStatus,
} from '../src/modules/registrations/entities/event-registration.entity.js';
import { User } from '../src/modules/users/entities/user.entity.js';
import { truncateAllTables } from './utils/database.js';
import { PgErrorCode, expectDbError } from './utils/expect-db-error.js';
import {
  createAdmin,
  createCommunity,
  createEvent,
  createUser,
  grantPermissions,
} from './utils/factories.js';
import { assertTestDatabase } from './utils/test-app.js';

/**
 * Plan 5.9: iş kuralları yalnızca kodda değil veritabanında da korunur.
 * Bu testler kısıtların migration ile gerçekten oluştuğunu gerçek PostgreSQL'de sınar.
 */
describe('Veritabanı şeması ve kuralları', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    dataSource = moduleRef.get(DataSource);
    assertTestDatabase(dataSource);
    await truncateAllTables(dataSource);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  it("migration'lar entity'lerle birebir uyumlu (eksik migration yok)", async () => {
    const pending = await dataSource.driver.createSchemaBuilder().log();
    const queries = pending.upQueries.map((query) => query.query);

    expect(queries).toEqual([]);
  });

  describe('memberships', () => {
    it('aynı topluluğa ikinci bekleyen başvuruyu reddeder', async () => {
      const user = await createUser(dataSource);
      const community = await createCommunity(dataSource);
      const repo = dataSource.getRepository(Membership);

      await repo.save({ communityId: community.id, userId: user.id });

      await expectDbError(
        repo.save({ communityId: community.id, userId: user.id }),
        PgErrorCode.UniqueViolation,
        'UQ_memberships_active_per_user',
      );
    });

    it('onaylı üyeyken yeni başvuruyu reddeder', async () => {
      const user = await createUser(dataSource);
      const community = await createCommunity(dataSource);
      const repo = dataSource.getRepository(Membership);

      await repo.save({
        communityId: community.id,
        userId: user.id,
        status: MembershipStatus.Approved,
      });

      await expectDbError(
        repo.save({ communityId: community.id, userId: user.id }),
        PgErrorCode.UniqueViolation,
        'UQ_memberships_active_per_user',
      );
    });

    it('reddedilen kullanıcı yeni satırla tekrar başvurabilir', async () => {
      const user = await createUser(dataSource);
      const community = await createCommunity(dataSource);
      const repo = dataSource.getRepository(Membership);

      await repo.save({
        communityId: community.id,
        userId: user.id,
        status: MembershipStatus.Rejected,
      });
      await repo.save({ communityId: community.id, userId: user.id });

      const rows = await repo.countBy({
        communityId: community.id,
        userId: user.id,
      });
      expect(rows).toBe(2);
    });
  });

  describe('memberships: yöneticilik yalnızca onaylı üyelikte', () => {
    it.each([
      MembershipStatus.Left,
      MembershipStatus.Rejected,
      MembershipStatus.Pending,
    ])('%s durumundaki satır ADMIN olamaz', async (status) => {
      const user = await createUser(dataSource);
      const community = await createCommunity(dataSource);

      await expectDbError(
        dataSource.getRepository(Membership).save({
          communityId: community.id,
          userId: user.id,
          status,
          role: MembershipRole.Admin,
        }),
        PgErrorCode.CheckViolation,
        'CHK_memberships_admin_is_approved',
      );
    });

    it('yönetici, rolü bırakmadan LEFT durumuna çekilemez', async () => {
      const user = await createUser(dataSource);
      const community = await createCommunity(dataSource);
      const repo = dataSource.getRepository(Membership);
      const admin = await repo.save({
        communityId: community.id,
        userId: user.id,
        status: MembershipStatus.Approved,
        role: MembershipRole.Admin,
      });

      await expectDbError(
        repo.update({ id: admin.id }, { status: MembershipStatus.Left }),
        PgErrorCode.CheckViolation,
        'CHK_memberships_admin_is_approved',
      );

      await repo.update(
        { id: admin.id },
        { status: MembershipStatus.Left, role: MembershipRole.Member },
      );
      const left = await repo.findOneByOrFail({ id: admin.id });
      expect(left.status).toBe(MembershipStatus.Left);
    });
  });

  describe('admin_permissions', () => {
    it('aynı izni aynı yöneticiye ikinci kez vermeyi reddeder', async () => {
      const user = await createUser(dataSource);
      const community = await createCommunity(dataSource);
      const membership = await createAdmin(dataSource, community.id, user.id, [
        CommunityPermission.Events,
      ]);

      await expectDbError(
        grantPermissions(dataSource, membership.id, [
          CommunityPermission.Events,
        ]),
        PgErrorCode.UniqueViolation,
        'UQ_admin_permissions_membership_permission',
      );
    });

    it('aynı izin farklı yöneticilere ve farklı izinler aynı yöneticiye verilebilir', async () => {
      const community = await createCommunity(dataSource);
      const first = await createUser(dataSource);
      const second = await createUser(dataSource);
      const firstMembership = await createAdmin(
        dataSource,
        community.id,
        first.id,
        [CommunityPermission.Events, CommunityPermission.Members],
      );
      await createAdmin(dataSource, community.id, second.id, [
        CommunityPermission.Events,
      ]);

      const rows = await dataSource
        .getRepository(AdminPermission)
        .findBy({ membershipId: firstMembership.id });
      expect(rows.map((row) => row.permission).sort()).toEqual([
        'EVENTS',
        'MEMBERS',
      ]);
    });

    it('listede olmayan izni reddeder', async () => {
      const user = await createUser(dataSource);
      const community = await createCommunity(dataSource);
      const membership = await createAdmin(
        dataSource,
        community.id,
        user.id,
        [],
      );

      await expect(
        grantPermissions(dataSource, membership.id, [
          'HER_SEY' as CommunityPermission,
        ]),
      ).rejects.toThrow(/admin_permissions_permission_enum/);
    });

    it('veren kişi ve verilme zamanı saklanır; platform yöneticisinin verdiğinde veren boştur', async () => {
      const community = await createCommunity(dataSource);
      const granter = await createUser(dataSource);
      const admin = await createUser(dataSource);
      const membership = await createAdmin(dataSource, community.id, admin.id, [
        CommunityPermission.Community,
      ]);
      await grantPermissions(
        dataSource,
        membership.id,
        [CommunityPermission.Events],
        granter.id,
      );

      const rows = await dataSource.getRepository(AdminPermission).find({
        where: { membershipId: membership.id },
        order: { permission: 'ASC' },
      });
      const byPermission = new Map(rows.map((row) => [row.permission, row]));

      expect(byPermission.get(CommunityPermission.Community)?.grantedById).toBe(
        null,
      );
      expect(byPermission.get(CommunityPermission.Events)?.grantedById).toBe(
        granter.id,
      );
      expect(
        byPermission.get(CommunityPermission.Events)?.grantedAt,
      ).toBeInstanceOf(Date);
    });
  });

  describe('grantAllPermissions', () => {
    const permissionsOf = (membershipId: string) =>
      dataSource.getRepository(AdminPermission).find({
        where: { membershipId },
        order: { permission: 'ASC' },
      });

    async function adminMembership() {
      const user = await createUser(dataSource);
      const community = await createCommunity(dataSource);
      return createAdmin(dataSource, community.id, user.id, []);
    }

    it('beş izni de verir; veren belirtilmezse boş kalır', async () => {
      const membership = await adminMembership();

      await grantAllPermissions(dataSource.manager, membership.id);

      const rows = await permissionsOf(membership.id);
      expect(rows.map((row) => row.permission)).toEqual([
        'MEMBERS',
        'EVENTS',
        'ANNOUNCEMENTS',
        'COMMUNITY',
        'ADMINS',
      ]);
      expect(rows.every((row) => row.grantedById === null)).toBe(true);
    });

    it('veren kişi belirtilirse onu kaydeder', async () => {
      const membership = await adminMembership();
      const granter = await createUser(dataSource);

      await grantAllPermissions(dataSource.manager, membership.id, granter.id);

      const rows = await permissionsOf(membership.id);
      expect(rows).toHaveLength(5);
      expect(rows.every((row) => row.grantedById === granter.id)).toBe(true);
    });

    it('tekrar çağrılabilir; var olan izne ve onu verene dokunmaz', async () => {
      const membership = await adminMembership();
      const granter = await createUser(dataSource);
      await grantPermissions(
        dataSource,
        membership.id,
        [CommunityPermission.Events],
        granter.id,
      );

      await grantAllPermissions(dataSource.manager, membership.id);
      await grantAllPermissions(dataSource.manager, membership.id);

      const rows = await permissionsOf(membership.id);
      expect(rows).toHaveLength(5);
      const granters = new Map(
        rows.map((row) => [row.permission, row.grantedById]),
      );
      expect(granters.get(CommunityPermission.Events)).toBe(granter.id);
      expect(granters.get(CommunityPermission.Admins)).toBe(null);
    });

    it("çağıranın transaction'ına katılır: geri alınırsa izin de yazılmaz", async () => {
      const membership = await adminMembership();

      await expect(
        dataSource.transaction(async (manager) => {
          await grantAllPermissions(manager, membership.id);
          throw new Error('geri al');
        }),
      ).rejects.toThrow('geri al');

      expect(await permissionsOf(membership.id)).toEqual([]);
    });
  });

  describe('communities', () => {
    it('listede olmayan rengi reddeder', async () => {
      await expectDbError(
        createCommunity(dataSource, { brandColor: 'mor' as BrandColor }),
        PgErrorCode.CheckViolation,
        'CHK_communities_brand_color',
      );
    });

    it('5 başvuru sorusunu kabul eder, 6. soruyu ve liste olmayan değeri reddeder', async () => {
      const questions = (count: number) =>
        Array.from({ length: count }, (_, i) => ({
          id: `soru-${i}`,
          text: `Soru ${i}`,
        }));

      const community = await createCommunity(dataSource, {
        applicationQuestions: questions(5),
      });
      expect(community.applicationQuestions).toHaveLength(5);

      await expectDbError(
        createCommunity(dataSource, { applicationQuestions: questions(6) }),
        PgErrorCode.CheckViolation,
        'CHK_communities_application_questions_max',
      );
      await expectDbError(
        createCommunity(dataSource, {
          applicationQuestions: {} as unknown as [],
        }),
        PgErrorCode.CheckViolation,
        'CHK_communities_application_questions_max',
      );
    });

    it('yeni topluluk ve yeni başvuru boş soru ve cevap listesiyle başlar', async () => {
      const community = await createCommunity(dataSource);
      const user = await createUser(dataSource);
      const membership = await dataSource
        .getRepository(Membership)
        .save({ communityId: community.id, userId: user.id });

      const [row]: { questions: unknown; answers: unknown }[] =
        await dataSource.query(
          `SELECT c.application_questions AS questions, m.application_answers AS answers
           FROM memberships m JOIN communities c ON c.id = m.community_id
           WHERE m.id = $1`,
          [membership.id],
        );
      expect(row).toEqual({ questions: [], answers: [] });
    });

    it('aynı slug ile ikinci topluluğu reddeder', async () => {
      await createCommunity(dataSource, { slug: 'ayni-slug' });

      await expectDbError(
        createCommunity(dataSource, { slug: 'ayni-slug' }),
        PgErrorCode.UniqueViolation,
        'UQ_communities_slug',
      );
    });
  });

  describe('event_registrations', () => {
    it('aynı etkinliğe ikinci aktif kaydı reddeder', async () => {
      const user = await createUser(dataSource);
      const community = await createCommunity(dataSource);
      const event = await createEvent(dataSource, community.id);
      const repo = dataSource.getRepository(EventRegistration);

      await repo.save({ eventId: event.id, userId: user.id });

      await expectDbError(
        repo.save({ eventId: event.id, userId: user.id }),
        PgErrorCode.UniqueViolation,
        'UQ_event_registrations_active_per_user',
      );
    });

    it('iptal ettikten sonra yeni satırla tekrar kayıt olunabilir', async () => {
      const user = await createUser(dataSource);
      const community = await createCommunity(dataSource);
      const event = await createEvent(dataSource, community.id);
      const repo = dataSource.getRepository(EventRegistration);

      await repo.save({
        eventId: event.id,
        userId: user.id,
        status: RegistrationStatus.Cancelled,
        cancelledAt: new Date(),
      });
      await repo.save({ eventId: event.id, userId: user.id });

      expect(await repo.countBy({ eventId: event.id, userId: user.id })).toBe(
        2,
      );
    });
  });

  describe('users', () => {
    it('aynı e-postayla ikinci hesabı reddeder', async () => {
      await createUser(dataSource, { email: 'ayni@example.com' });

      await expectDbError(
        createUser(dataSource, { email: 'ayni@example.com' }),
        PgErrorCode.UniqueViolation,
        'UQ_users_email',
      );
    });

    it('büyük harfli e-postayı reddeder (küçük harfe çevrilip saklanmalı)', async () => {
      await expectDbError(
        createUser(dataSource, { email: 'Buyuk@Example.com' }),
        PgErrorCode.CheckViolation,
        'CHK_users_email_lowercase',
      );
    });

    it('yeni kullanıcıya veritabanı varsayılanlarını verir', async () => {
      const created = await createUser(dataSource);
      const user = await dataSource
        .getRepository(User)
        .findOneByOrFail({ id: created.id });

      expect(user.isPlatformAdmin).toBe(false);
      expect(user.emailNotificationsEnabled).toBe(true);
      expect(user.tokenVersion).toBe(0);
      expect(user.emailVerifiedAt).toBeNull();
      expect(user.deletedAt).toBeNull();
    });
  });

  describe('hash alanları (select: false)', () => {
    it('kullanıcı normal sorguda passwordHash olmadan gelir', async () => {
      const created = await createUser(dataSource, {
        passwordHash: 'gizli-hash',
      });
      const repo = dataSource.getRepository(User);

      const user = await repo.findOneByOrFail({ id: created.id });
      expect(user.passwordHash).toBeUndefined();

      const viaQueryBuilder = await repo
        .createQueryBuilder('user')
        .where('user.id = :id', { id: created.id })
        .getOneOrFail();
      expect(viaQueryBuilder.passwordHash).toBeUndefined();
    });

    it('passwordHash yalnızca açıkça istenince gelir (giriş senaryosu)', async () => {
      const created = await createUser(dataSource, {
        passwordHash: 'gizli-hash',
      });

      const user = await dataSource
        .getRepository(User)
        .createQueryBuilder('user')
        .addSelect('user.passwordHash')
        .where('user.id = :id', { id: created.id })
        .getOneOrFail();

      expect(user.passwordHash).toBe('gizli-hash');
    });

    it('ilişkiyle yüklenen kullanıcıda da passwordHash gelmez', async () => {
      const user = await createUser(dataSource, { passwordHash: 'gizli-hash' });
      const community = await createCommunity(dataSource);
      const repo = dataSource.getRepository(Membership);
      const membership = await repo.save({
        communityId: community.id,
        userId: user.id,
      });

      const loaded = await repo.findOneOrFail({
        where: { id: membership.id },
        relations: { user: true },
      });

      expect(loaded.user?.email).toBe(user.email);
      expect(loaded.user?.passwordHash).toBeUndefined();
      expect(JSON.stringify(loaded)).not.toContain('gizli-hash');
    });

    it("sıfırlama token'ı hash ile bulunur ama tokenHash geri dönmez", async () => {
      const user = await createUser(dataSource);
      const repo = dataSource.getRepository(PasswordResetToken);
      await repo.save({
        userId: user.id,
        tokenHash: 'token-hash-1',
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      });

      const found = await repo.findOneByOrFail({ tokenHash: 'token-hash-1' });

      expect(found.userId).toBe(user.id);
      expect(found.tokenHash).toBeUndefined();
    });
  });

  describe('email_verification_tokens', () => {
    it('token hash ile bulunur ama tokenHash geri dönmez', async () => {
      const user = await createUser(dataSource);
      const repo = dataSource.getRepository(EmailVerificationToken);
      await repo.save({
        userId: user.id,
        tokenHash: 'dogrulama-hash-1',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });

      const found = await repo.findOneByOrFail({
        tokenHash: 'dogrulama-hash-1',
      });

      expect(found.userId).toBe(user.id);
      expect(found.usedAt).toBeNull();
      expect(found.tokenHash).toBeUndefined();
    });

    it("aynı hash ile ikinci token'ı reddeder", async () => {
      const user = await createUser(dataSource);
      const repo = dataSource.getRepository(EmailVerificationToken);
      const token = {
        userId: user.id,
        tokenHash: 'dogrulama-hash-2',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      };
      // save() verdiği nesneye id yazar; ikinci kayıt için yeni nesne gerekir.
      await repo.save({ ...token });

      await expectDbError(
        repo.save({ ...token }),
        PgErrorCode.UniqueViolation,
        'UQ_email_verification_tokens_token_hash',
      );
    });
  });

  describe('events', () => {
    it('bitişi başlangıçtan önce olan etkinliği reddeder', async () => {
      const community = await createCommunity(dataSource);
      const startsAt = new Date('2027-03-01T10:00:00Z');

      await expectDbError(
        createEvent(dataSource, community.id, {
          startsAt,
          endsAt: startsAt,
        }),
        PgErrorCode.CheckViolation,
        'CHK_events_ends_after_starts',
      );
    });

    it('son kayıt tarihi başlangıçtan sonra olan etkinliği reddeder', async () => {
      const community = await createCommunity(dataSource);
      const startsAt = new Date('2027-03-01T10:00:00Z');

      await expectDbError(
        createEvent(dataSource, community.id, {
          startsAt,
          endsAt: new Date('2027-03-01T12:00:00Z'),
          registrationDeadline: new Date('2027-03-01T10:00:01Z'),
        }),
        PgErrorCode.CheckViolation,
        'CHK_events_deadline_not_after_start',
      );
    });

    it('sıfır kapasiteyi reddeder, boş kapasiteyi (sınırsız) kabul eder', async () => {
      const community = await createCommunity(dataSource);

      await expectDbError(
        createEvent(dataSource, community.id, { capacity: 0 }),
        PgErrorCode.CheckViolation,
        'CHK_events_capacity_positive',
      );

      const unlimited = await createEvent(dataSource, community.id, {
        capacity: null,
      });
      const saved = await dataSource
        .getRepository(Event)
        .findOneByOrFail({ id: unlimited.id });
      expect(saved.capacity).toBeNull();
    });
  });
});
