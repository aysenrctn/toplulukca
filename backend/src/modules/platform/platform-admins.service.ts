import { HttpStatus, Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { DataSource, type EntityManager, In } from 'typeorm';
import { AppException, notFound } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { isUniqueViolation } from '../../common/utils/db-errors.js';
import {
  alreadyAdmin,
  assertNotLastManager,
  demoteToMember,
  hasOtherManager,
  lockAdminRoster,
  permissionNotGrantable,
  removePermission,
} from '../memberships/admin-roster.js';
import { CommunityPermission } from '../memberships/community-permission.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from '../memberships/entities/membership.entity.js';
import { grantAllPermissions } from '../memberships/grant-all-permissions.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { findFutureAdmin } from './find-future-admin.js';

/**
 * Platform yöneticisinin topluluk yöneticilerini ataması ve çıkarması (plan 7.10).
 * Topluluk içi işlemlerle aynı kilidi kullanır: ikisi aynı anda gelse de topluluk
 * yöneticisiz ya da yönetici atayamaz hâle gelmez.
 */
@Injectable()
export class PlatformAdminsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * E-postasıyla bulunan kişiyi bütün izinlerle yönetici yapar. Kişi üye değilse üyeliği de
   * oluşur; bekleyen başvurusu varsa kabul edilmiş sayılır.
   */
  async add(
    communityId: string,
    email: string,
    actorId: string,
  ): Promise<void> {
    if (!isUUID(communityId)) throw notFound();
    const attempt = () =>
      this.dataSource.transaction((tx) =>
        this.addInTransaction(tx, communityId, email, actorId),
      );
    try {
      await attempt();
    } catch (error) {
      // Kişi tam o anda başvurduysa yeni satır onunla çakışır; ikinci denemede
      // başvurusu görünür ve o satır kullanılır.
      if (!isUniqueViolation(error, 'UQ_memberships_active_per_user')) {
        throw error;
      }
      await attempt();
    }
  }

  /** Yöneticiliği alır; kişi üye olarak kalır. Topluluk yöneticisiz bırakılamaz. */
  async remove(communityId: string, userId: string): Promise<void> {
    if (!isUUID(communityId)) throw notFound();
    await this.dataSource.transaction(async (tx) => {
      const roster = await lockAdminRoster(tx, communityId);
      const target = roster.find((admin) => admin.userId === userId);
      if (!target) throw notFound();
      if (roster.length === 1) {
        throw new AppException(
          ErrorCode.LastAdminCannotBeRemoved,
          'Bu kişi topluluğun tek yöneticisi. Önce başka bir yönetici ekle.',
          HttpStatus.CONFLICT,
        );
      }
      assertNotLastManager(
        roster,
        target,
        'Bu kişi yönetici atayabilen tek yönetici. Önce bu izne sahip başka bir yönetici ekle.',
      );
      await demoteToMember(tx, target.membershipId);
      await this.notify(tx, communityId, userId);
    });
  }

  /**
   * Tek bir izni geri alır (plan 3.4, karar #21). Platformun verdiği izinler ile, veren
   * yönetici ayrılmışsa ve toplulukta izni geri alabilecek (`ADMINS` izni olan) başka
   * yönetici yoksa o izinler geri alınabilir. Diğerleri topluluğun kendi işidir.
   */
  async revokePermission(
    communityId: string,
    userId: string,
    permission: CommunityPermission,
  ): Promise<void> {
    if (!isUUID(communityId)) throw notFound();
    await this.dataSource.transaction(async (tx) => {
      const roster = await lockAdminRoster(tx, communityId);
      const target = roster.find((admin) => admin.userId === userId);
      const given = target?.permissions.find(
        (item) => item.permission === permission,
      );
      if (!target || !given) throw notFound();

      if (given.source === 'ADMIN') {
        throw permissionNotGrantable(
          'Bu izni topluluğun bir yöneticisi verdi; yalnızca o geri alabilir.',
        );
      }
      if (given.source === 'FORMER_ADMIN' && hasOtherManager(roster, target)) {
        throw permissionNotGrantable(
          'Bu izni topluluğun yönetici atayabilen bir yöneticisi geri alabilir.',
        );
      }
      if (permission === CommunityPermission.Admins) {
        assertNotLastManager(
          roster,
          target,
          'Bu kişi yönetici atayabilen tek yönetici. Önce bu izne sahip başka bir yönetici ekle.',
        );
      }
      await removePermission(tx, target, permission);
      await this.notify(tx, communityId, userId);
    });
  }

  private async addInTransaction(
    tx: EntityManager,
    communityId: string,
    email: string,
    actorId: string,
  ): Promise<void> {
    const roster = await lockAdminRoster(tx, communityId);
    const user = await findFutureAdmin(tx, email);
    if (roster.some((admin) => admin.userId === user.id)) throw alreadyAdmin();

    // Satır kilitlenir: kişi aynı anda ayrılamaz, başvurusunu geri çekemez ve başvurusuna
    // topluluk yöneticisi karar veremez.
    const active = await tx.findOne(Membership, {
      where: {
        communityId,
        userId: user.id,
        status: In([MembershipStatus.Pending, MembershipStatus.Approved]),
      },
      lock: { mode: 'pessimistic_write' },
    });
    const wasMember = active?.status === MembershipStatus.Approved;
    const membership = await tx.save(Membership, {
      ...(active ? { id: active.id } : { communityId, userId: user.id }),
      role: MembershipRole.Admin,
      status: MembershipStatus.Approved,
      ...(wasMember ? {} : { decidedAt: new Date(), decidedById: actorId }),
    });
    await grantAllPermissions(tx, membership.id);

    if (active?.status === MembershipStatus.Pending) {
      await this.notifications.notifyMembershipDecision(tx, {
        userId: user.id,
        communityId,
        approved: true,
      });
    }
    await this.notify(tx, communityId, user.id);
  }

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
