import type { Paginated } from '../../../common/utils/paginate.js';
import type { PermissionSource } from '../../memberships/admin-roster.js';
import type { CommunityPermission } from '../../memberships/community-permission.js';

/** Topluluğun bir yöneticisi. E-postası dönmez (plan 6). */
export interface PlatformCommunityAdminResponse {
  /** Kullanıcı kimliği (üyelik kimliği değil); yönetici çıkarma adresinde kullanılır. */
  userId: string;
  fullName: string;
  /** `source`: `PLATFORM` olanı platform yöneticisi geri alabilir (plan 7.10). */
  permissions: { permission: CommunityPermission; source: PermissionSource }[];
}

/**
 * Platform yöneticisinin gördüğü topluluk (plan 7.10). Topluluğun özel verisi
 * (başvurular, üye listesi, kayıtlar) burada yoktur: bu rol ona erişim vermez (plan 3.1).
 */
export interface PlatformCommunityResponse {
  id: string;
  name: string;
  slug: string;
  shortDescription: string;
  city: string;
  category: string;
  isActive: boolean;
  /** Ada göre sıralı. */
  admins: PlatformCommunityAdminResponse[];
}

export interface PlatformCommunityListResponse {
  items: PlatformCommunityResponse[];
  meta: Paginated<never>['meta'] & {
    /** Aramaya uyar, `isActive` süzgecine uymaz: sekmelerdeki sayılar için. */
    statusCounts: { active: number; passive: number };
  };
}
