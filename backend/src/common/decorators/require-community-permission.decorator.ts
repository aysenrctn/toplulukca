import { SetMetadata } from '@nestjs/common';
import type { CommunityPermission } from '../../modules/memberships/community-permission.js';

export const COMMUNITY_PERMISSIONS_KEY = 'toplulukca:communityPermissions';

/** `all`: izinlerin hepsi gerekir. `any`: en az biri yeter. */
export interface CommunityPermissionRequirement {
  match: 'all' | 'any';
  permissions: CommunityPermission[];
}

// Bütün dekoratörler aynı anahtara yazar: uca yazılan, controller'dakini türü ne olursa
// olsun ezer.
const requirement = (
  match: CommunityPermissionRequirement['match'],
  permissions: CommunityPermission[],
) =>
  SetMetadata<string, CommunityPermissionRequirement>(
    COMMUNITY_PERMISSIONS_KEY,
    { match, permissions },
  );

/**
 * Yönetim ucunun istediği izin (plan 3.2, 3.4). `CommunityAdminGuard` ile birlikte çalışır:
 *
 *   @Controller('manage/:communitySlug/events')
 *   @UseGuards(CommunityAdminGuard)
 *   @RequireCommunityPermission(CommunityPermission.Events)
 *
 * Controller'a yazılırsa bütün uçlarına uygulanır; uca yazılan, controller'dakini ezer.
 * Birden çok izin verilirse hepsi istenir. İzni olmayan yönetici
 * `403 COMMUNITY_PERMISSION_REQUIRED` alır.
 */
export const RequireCommunityPermission = (
  ...permissions: [CommunityPermission, ...CommunityPermission[]]
) => requirement('all', permissions);

/**
 * Verilen izinlerden **en az birini** ister; birden çok işin kullandığı uçlar için
 * (ör. üye listesi: `MEMBERS` ya da `ADMINS`). Hiçbiri yoksa yanıt yine
 * `403 COMMUNITY_PERMISSION_REQUIRED` olur.
 */
export const RequireAnyCommunityPermission = (
  ...permissions: [
    CommunityPermission,
    CommunityPermission,
    ...CommunityPermission[],
  ]
) => requirement('any', permissions);

/**
 * İzin istemeyen, topluluğun her yöneticisine açık uçlar için (plan 3.4: panel özeti
 * ve yönetici listesi). Bilerek yazılır: `/manage/...` altındaki her uç ya bir izin
 * ister ya da bunu taşır; ikisi de yoksa guard isteği geçirmez.
 */
export const AnyCommunityAdmin = () => requirement('all', []);
