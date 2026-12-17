import { HttpStatus } from '@nestjs/common';
import { type EntityManager, In } from 'typeorm';
import { AppException, notFound } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { TURKISH_COLLATION } from '../../common/utils/turkish-collation.js';
import { Community } from '../communities/entities/community.entity.js';
import {
  ALL_COMMUNITY_PERMISSIONS,
  CommunityPermission,
} from './community-permission.js';
import { AdminPermission } from './entities/admin-permission.entity.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from './entities/membership.entity.js';

/**
 * İzni kim verdi (plan 3.4). "Veren hâlâ yönetici mi" sorusunun cevabı saklanmaz,
 * her okumada üyelik tablosundan çıkarılır (karar #21).
 */
export type PermissionSource = 'PLATFORM' | 'ADMIN' | 'FORMER_ADMIN';

export interface RosterPermission {
  permission: CommunityPermission;
  source: PermissionSource;
  /** İzni veren kullanıcı; platform verdiyse `null`. */
  grantedById: string | null;
}

/** Bir topluluğun bir yöneticisi ve izinleri. */
export interface RosterAdmin {
  membershipId: string;
  communityId: string;
  userId: string;
  fullName: string;
  /** Sabit sırayla (`ALL_COMMUNITY_PERMISSIONS`). */
  permissions: RosterPermission[];
}

/**
 * Verilen toplulukların yöneticileri, ada göre. Topluluk sayısından bağımsız iki sorgu
 * atılır. E-posta veritabanından okunmaz.
 */
export async function findAdmins(
  manager: EntityManager,
  communityIds: string[],
): Promise<RosterAdmin[]> {
  if (communityIds.length === 0) return [];
  const memberships = await manager
    .createQueryBuilder(Membership, 'membership')
    .innerJoin('membership.user', 'admin')
    .select([
      'membership.id',
      'membership.communityId',
      'membership.userId',
      'admin.id',
      'admin.fullName',
    ])
    .where({
      communityId: In(communityIds),
      status: MembershipStatus.Approved,
      role: MembershipRole.Admin,
    })
    .orderBy(`admin.fullName COLLATE "${TURKISH_COLLATION}"`, 'ASC')
    .addOrderBy('membership.id', 'ASC')
    .getMany();
  if (memberships.length === 0) return [];

  const rows = await manager.findBy(AdminPermission, {
    membershipId: In(memberships.map((membership) => membership.id)),
  });
  const adminKey = (communityId: string, userId: string) =>
    `${communityId}:${userId}`;
  const current = new Set(
    memberships.map((item) => adminKey(item.communityId, item.userId)),
  );
  const sourceOf = (communityId: string, row: AdminPermission) => {
    if (row.grantedById === null) return 'PLATFORM';
    return current.has(adminKey(communityId, row.grantedById))
      ? 'ADMIN'
      : 'FORMER_ADMIN';
  };

  return memberships.map(({ id, communityId, userId, user }) => {
    const own = new Map(
      rows
        .filter((row) => row.membershipId === id)
        .map((row) => [row.permission, row]),
    );
    return {
      membershipId: id,
      communityId,
      userId,
      fullName: user?.fullName ?? '',
      permissions: ALL_COMMUNITY_PERMISSIONS.flatMap((permission) => {
        const row = own.get(permission);
        return row
          ? [
              {
                permission,
                source: sourceOf(communityId, row),
                grantedById: row.grantedById,
              },
            ]
          : [];
      }),
    };
  });
}

/**
 * Topluluk satırını kilitler ve yönetici kadrosunu okur. Kadroyu değiştiren her işlem
 * (atama, izin verme ve geri alma, yöneticiliği bırakma, topluluktan ayrılma) buradan
 * başlar (plan 7.5): kilit alındıktan sonra kadro değişemez, son yönetici kuralları aynı
 * anda gelen isteklerle delinmez. Karar, guard'ın okuduğuna değil bu listeye bakarak
 * verilir; arada yetkisi alınmış kişinin isteği böylece düşer.
 *
 * Kilit `FOR NO KEY UPDATE` türündedir: topluluğa o sırada yazılan başvuru ve etkinlik
 * satırlarının yabancı anahtar kontrolünü bekletmez.
 */
export async function lockAdminRoster(
  tx: EntityManager,
  communityId: string,
): Promise<RosterAdmin[]> {
  const community = await tx.findOne(Community, {
    select: { id: true },
    where: { id: communityId },
    lock: { mode: 'for_no_key_update' },
  });
  if (!community) throw notFound();
  return findAdmins(tx, [communityId]);
}

export function hasPermission(
  admin: RosterAdmin,
  permission: CommunityPermission,
): boolean {
  return admin.permissions.some((item) => item.permission === permission);
}

/** Yönetici atayabilen (`ADMINS`) başka bir yönetici var mı? */
export function hasOtherManager(
  roster: RosterAdmin[],
  admin: RosterAdmin,
): boolean {
  return roster.some(
    (other) =>
      other.membershipId !== admin.membershipId &&
      hasPermission(other, CommunityPermission.Admins),
  );
}

/**
 * Topluluğun her zaman `ADMINS` iznine sahip en az bir yöneticisi olur (plan 3.4).
 * Yönetici kadrodan çıkacaksa ya da bu iznini kaybedecekse önce buna bakılır.
 */
export function assertNotLastManager(
  roster: RosterAdmin[],
  admin: RosterAdmin,
  message: string,
): void {
  if (
    hasPermission(admin, CommunityPermission.Admins) &&
    !hasOtherManager(roster, admin)
  ) {
    throw new AppException(
      ErrorCode.LastAdminManager,
      message,
      HttpStatus.CONFLICT,
    );
  }
}

/** Yöneticiliği bitirir: izin satırları silinir, kişi üye olarak kalır. */
export async function demoteToMember(
  tx: EntityManager,
  membershipId: string,
): Promise<void> {
  await tx.delete(AdminPermission, { membershipId });
  await tx.update(
    Membership,
    { id: membershipId },
    { role: MembershipRole.Member },
  );
}

/**
 * Tek bir izni siler. Son izni de giden kişi üyeliğe döner; izni olmayan yönetici
 * kalmaz (plan 3.4).
 */
export async function removePermission(
  tx: EntityManager,
  admin: RosterAdmin,
  permission: CommunityPermission,
): Promise<void> {
  const isLastOne = admin.permissions.every(
    (item) => item.permission === permission,
  );
  if (isLastOne) {
    await demoteToMember(tx, admin.membershipId);
    return;
  }
  await tx.delete(AdminPermission, {
    membershipId: admin.membershipId,
    permission,
  });
}

/** Adresteki `:permission` değeri; tanınmayan izin, olmayan kayıtla aynı 404'ü verir. */
export function parsePermission(value: string): CommunityPermission {
  const permission = ALL_COMMUNITY_PERMISSIONS.find(
    (item: string) => item === value,
  );
  if (!permission) throw notFound();
  return permission;
}

export const alreadyAdmin = () =>
  new AppException(
    ErrorCode.MembershipAlreadyAdmin,
    'Bu kişi zaten topluluğun yöneticisi.',
    HttpStatus.CONFLICT,
  );

export const permissionNotGrantable = (message: string) =>
  new AppException(
    ErrorCode.PermissionNotGrantable,
    message,
    HttpStatus.FORBIDDEN,
  );
