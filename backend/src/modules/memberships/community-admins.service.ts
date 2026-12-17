import { HttpStatus, Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { DataSource, type EntityManager, IsNull } from 'typeorm';
import {
  AppException,
  communityPermissionRequired,
  notFound,
} from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import {
  alreadyAdmin,
  assertNotLastManager,
  demoteToMember,
  findAdmins,
  hasPermission,
  lockAdminRoster,
  permissionNotGrantable,
  removePermission,
  type RosterAdmin,
} from './admin-roster.js';
import { CommunityPermission } from './community-permission.js';
import { AdminPermission } from './entities/admin-permission.entity.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from './entities/membership.entity.js';

/**
 * Topluluğun kendi yöneticilerinin birbirini yönetmesi (plan 3.4, 7.5; karar #7, #21).
 *
 * `actorId` her zaman oturumdaki kullanıcıdır. Her değişiklik topluluk satırı kilitliyken
 * yapılır ve aynı transaction'da bildirim yazar.
 */
@Injectable()
export class CommunityAdminsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly notifications: NotificationsService,
  ) {}

  findAll(communityId: string): Promise<RosterAdmin[]> {
    return findAdmins(this.dataSource.manager, [communityId]);
  }

  /**
   * Üyeyi, verilen izinlerle yönetici yapar. Yalnızca bu topluluğun onaylı ve e-postası
   * doğrulanmış üyesi yönetici olabilir.
   */
  async promote(
    communityId: string,
    actorId: string,
    membershipId: string,
    permissions: CommunityPermission[],
  ): Promise<void> {
    if (!isUUID(membershipId)) throw notFound();
    await this.dataSource.transaction(async (tx) => {
      const roster = await lockAdminRoster(tx, communityId);
      const actor = requireManager(roster, actorId);
      assertGrantable(actor, permissions);

      const member = await tx.findOne(Membership, {
        where: {
          id: membershipId,
          communityId,
          status: MembershipStatus.Approved,
          user: { deletedAt: IsNull() },
        },
        relations: { user: true },
      });
      if (!member) throw notFound();
      if (member.role === MembershipRole.Admin) throw alreadyAdmin();
      if (!member.user?.emailVerifiedAt) {
        throw new AppException(
          ErrorCode.EmailNotVerified,
          'Bu üye e-posta adresini henüz doğrulamamış. Doğruladıktan sonra yönetici yapılabilir.',
          HttpStatus.FORBIDDEN,
        );
      }

      // Sıradan üye kilit almadan ayrılabilir; arada ayrıldıysa satır değişmez.
      const promoted = await tx.update(
        Membership,
        {
          id: membershipId,
          status: MembershipStatus.Approved,
          role: MembershipRole.Member,
        },
        { role: MembershipRole.Admin },
      );
      if (!promoted.affected) throw notFound();
      await insertPermissions(tx, membershipId, permissions, actorId);
      await this.notify(tx, communityId, member.userId);
    });
  }

  /**
   * Yöneticiye izin verir. Zaten sahip olduğu izne ve onu verene dokunulmaz; yeni bir şey
   * verilmediyse bildirim de oluşmaz.
   */
  async grant(
    communityId: string,
    actorId: string,
    membershipId: string,
    permissions: CommunityPermission[],
  ): Promise<void> {
    await this.dataSource.transaction(async (tx) => {
      const roster = await lockAdminRoster(tx, communityId);
      const actor = requireManager(roster, actorId);
      const target = requireAdmin(roster, membershipId);
      assertGrantable(actor, permissions);

      const missing = permissions.filter(
        (permission) => !hasPermission(target, permission),
      );
      if (missing.length === 0) return;
      await insertPermissions(tx, target.membershipId, missing, actorId);
      await this.notify(tx, communityId, target.userId);
    });
  }

  /**
   * İzni geri alır ya da kişinin kendi iznini bırakmasını sağlar. Kim geri alabilir:
   * - kendi iznini herkes bırakabilir;
   * - başkasının iznini, veren kişi yönetici olduğu sürece yalnızca o geri alır;
   * - veren artık yönetici değilse `ADMINS` iznine sahip herhangi bir yönetici (karar #21);
   * - platformun verdiği izni yalnızca platform yöneticisi.
   */
  async revoke(
    communityId: string,
    actorId: string,
    membershipId: string,
    permission: CommunityPermission,
  ): Promise<void> {
    await this.dataSource.transaction(async (tx) => {
      const roster = await lockAdminRoster(tx, communityId);
      const actor = requireActor(roster, actorId);
      const target = requireAdmin(roster, membershipId);
      const given = target.permissions.find(
        (item) => item.permission === permission,
      );
      if (!given) throw notFound();

      const isOwn = target.userId === actorId;
      const canRevoke =
        isOwn ||
        given.grantedById === actorId ||
        (given.source === 'FORMER_ADMIN' &&
          hasPermission(actor, CommunityPermission.Admins));
      if (!canRevoke) {
        throw permissionNotGrantable(
          given.source === 'PLATFORM'
            ? 'Bu izni platform verdi; yalnızca platform yöneticisi geri alabilir.'
            : given.source === 'ADMIN'
              ? 'Bu izni yalnızca veren yönetici geri alabilir.'
              : 'Bu izni yalnızca yönetici atayabilen bir yönetici geri alabilir.',
        );
      }
      if (permission === CommunityPermission.Admins) {
        assertNotLastManager(
          roster,
          target,
          isOwn
            ? 'Yönetici atayabilen tek kişi sensin. Önce bu izni başka bir yöneticiye ver.'
            : 'Bu kişi yönetici atayabilen tek yönetici. Önce bu izni başka bir yöneticiye ver.',
        );
      }

      await removePermission(tx, target, permission);
      await this.notify(tx, communityId, target.userId);
    });
  }

  /** Kendi yöneticiliğini bırakır; topluluğun üyesi olarak kalır. */
  async stepDown(communityId: string, actorId: string): Promise<void> {
    await this.dataSource.transaction(async (tx) => {
      const roster = await lockAdminRoster(tx, communityId);
      const own = requireActor(roster, actorId);
      assertNotLastManager(
        roster,
        own,
        'Yönetici atayabilen tek kişi sensin. Yöneticiliği bırakmadan önce bu izni başka bir yöneticiye ver.',
      );
      await demoteToMember(tx, own.membershipId);
      await this.notify(tx, communityId, actorId);
    });
  }

  /** Değişiklik yazıldıktan sonra çağrılır; yeni kadrodaki herkes haber alır (plan 8.1). */
  private notify(
    tx: EntityManager,
    communityId: string,
    userId: string,
  ): Promise<void> {
    return this.notifications.notifyAdminPermissionsChanged(tx, {
      communityId,
      userId,
    });
  }
}

/** İsteği yapan hâlâ yönetici mi? Guard baktı, ama kilit beklenirken değişmiş olabilir. */
function requireActor(roster: RosterAdmin[], actorId: string): RosterAdmin {
  const actor = roster.find((admin) => admin.userId === actorId);
  if (!actor) throw notFound();
  return actor;
}

function requireManager(roster: RosterAdmin[], actorId: string): RosterAdmin {
  const actor = requireActor(roster, actorId);
  if (!hasPermission(actor, CommunityPermission.Admins)) {
    throw communityPermissionRequired();
  }
  return actor;
}

/** Kadro yalnızca bu topluluğundur: başka topluluğun yöneticisi burada bulunmaz (plan 3.3). */
function requireAdmin(
  roster: RosterAdmin[],
  membershipId: string,
): RosterAdmin {
  const admin = roster.find((item) => item.membershipId === membershipId);
  if (!admin) throw notFound();
  return admin;
}

/** Kimse kendisinde olmayan izni veremez (plan 3.4). */
function assertGrantable(
  actor: RosterAdmin,
  permissions: CommunityPermission[],
): void {
  if (permissions.some((permission) => !hasPermission(actor, permission))) {
    throw permissionNotGrantable(
      'Yalnızca kendinde olan izinleri verebilirsin.',
    );
  }
}

async function insertPermissions(
  tx: EntityManager,
  membershipId: string,
  permissions: CommunityPermission[],
  grantedById: string,
): Promise<void> {
  await tx.insert(
    AdminPermission,
    permissions.map((permission) => ({
      membershipId,
      permission,
      grantedById,
    })),
  );
}
