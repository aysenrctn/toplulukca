import type { BrandColor } from '../../communities/brand-colors.js';
import type { CommunityPermission } from '../../memberships/community-permission.js';
import type { ManagedCommunity } from '../users.service.js';

/** Yönetim panelindeki topluluk seçimi için gereken kadarı (plan 7.3). */
export interface ManagedCommunityResponse {
  id: string;
  slug: string;
  name: string;
  brandColor: BrandColor;
  /**
   * Kullanıcının bu topluluktaki izinleri (plan 3.4). Panel yalnızca bunlara ait
   * bölümleri gösterir; asıl kontrol her istekte sunucuda yapılır.
   */
  permissions: CommunityPermission[];
  /** Pasif topluluk keşifte görünmez; yöneticisi yine yönetebilir. Panelde "pasif" etiketi için. */
  isActive: boolean;
}

export function toManagedCommunityResponse({
  community,
  permissions,
}: ManagedCommunity): ManagedCommunityResponse {
  return {
    id: community.id,
    slug: community.slug,
    name: community.name,
    brandColor: community.brandColor,
    permissions,
    isActive: community.isActive,
  };
}
