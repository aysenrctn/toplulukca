import type { PermissionSource, RosterAdmin } from '../admin-roster.js';
import type { CommunityPermission } from '../community-permission.js';

export interface AdminPermissionResponse {
  permission: CommunityPermission;
  /** `FORMER_ADMIN`: veren kişi artık yönetici değil; `ADMINS` izni olan geri alabilir. */
  source: PermissionSource;
  /** İzni veren yöneticinin listedeki `id` değeri; yalnızca `source: ADMIN` iken dolu. */
  grantedBy: string | null;
}

/**
 * Yönetim panelindeki yönetici (plan 3.4, 7.5). `id` üyelik kimliğidir; üye listesindeki
 * `id` ile aynıdır ve izin işlemlerinde yolda kullanılır. E-posta yer almaz (karar #6).
 */
export interface CommunityAdminResponse {
  id: string;
  fullName: string;
  /** Oturumdaki kişinin kendisi mi. */
  isMe: boolean;
  permissions: AdminPermissionResponse[];
}

/** Yönetici sayısı az olduğu için liste sayfalanmaz. */
export interface CommunityAdminListResponse {
  items: CommunityAdminResponse[];
}

export function toCommunityAdminListResponse(
  roster: RosterAdmin[],
  viewerId: string,
): CommunityAdminListResponse {
  const idOf = new Map(
    roster.map((admin) => [admin.userId, admin.membershipId]),
  );
  return {
    items: roster.map((admin) => ({
      id: admin.membershipId,
      fullName: admin.fullName,
      isMe: admin.userId === viewerId,
      permissions: admin.permissions.map(
        ({ permission, source, grantedById }) => ({
          permission,
          source,
          grantedBy: grantedById ? (idOf.get(grantedById) ?? null) : null,
        }),
      ),
    })),
  };
}
