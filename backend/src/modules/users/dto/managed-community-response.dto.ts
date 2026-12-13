import type { BrandColor } from '../../communities/brand-colors.js';
import type { Community } from '../../communities/entities/community.entity.js';

/** Yönetim panelindeki topluluk seçimi için gereken kadarı (plan 7.3). */
export interface ManagedCommunityResponse {
  id: string;
  slug: string;
  name: string;
  brandColor: BrandColor;
  /** Pasif topluluk keşifte görünmez; yöneticisi yine yönetebilir. Panelde "pasif" etiketi için. */
  isActive: boolean;
}

export function toManagedCommunityResponse(
  community: Community,
): ManagedCommunityResponse {
  return {
    id: community.id,
    slug: community.slug,
    name: community.name,
    brandColor: community.brandColor,
    isActive: community.isActive,
  };
}
