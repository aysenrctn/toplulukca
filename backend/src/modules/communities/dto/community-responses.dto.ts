import type { ViewerMembershipResponse } from '../../memberships/dto/membership-responses.dto.js';
import type { EventStatus } from '../../events/entities/event.entity.js';
import type { ApplicationQuestion } from '../application-question.js';
import type { BrandColor } from '../brand-colors.js';
import type { Community } from '../entities/community.entity.js';

/** Herkese açık topluluk sayfası (plan 7.4, 14.1). Üye listesi dönmez, yalnızca sayısı. */
export interface CommunityResponse {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  description: string;
  city: string;
  /** Kategori anahtarı (ör. `teknoloji`); görünen adı `/meta` listesinden gelir. */
  category: string;
  coverImageUrl: string | null;
  brandColor: BrandColor;
  audience: string | null;
  joinCondition: string | null;
  meetingFrequency: string | null;
  memberCount: number;
  /** Başvuru formu için; boşsa topluluk başvuruda bir şey sormaz. */
  applicationQuestions: ApplicationQuestion[];
  /** Oturum yoksa `null`. */
  viewer: ViewerMembershipResponse | null;
}

export function toCommunityResponse(
  community: Community,
  memberCount: number,
  viewer: ViewerMembershipResponse | null,
): CommunityResponse {
  return {
    id: community.id,
    slug: community.slug,
    name: community.name,
    shortDescription: community.shortDescription,
    description: community.description,
    city: community.city,
    category: community.category,
    coverImageUrl: community.coverImageUrl,
    brandColor: community.brandColor,
    audience: community.audience,
    joinCondition: community.joinCondition,
    meetingFrequency: community.meetingFrequency,
    memberCount,
    applicationQuestions: toQuestions(community.applicationQuestions),
    viewer,
  };
}

/** Saklanan sorulardan yalnızca sözleşmedeki alanları alır. */
export function toQuestions(
  questions: ApplicationQuestion[],
): ApplicationQuestion[] {
  return questions.map(({ id, text }) => ({ id, text }));
}

/**
 * Yönetim paneli özeti (plan 7.4). Yöneticinin izni olmayan bölüm `null` döner
 * (plan 3.4): başvuru sayıları MEMBERS, yaklaşan etkinlikler EVENTS izni ister.
 */
export interface CommunityOverviewResponse {
  memberCount: number;
  applications: {
    pendingCount: number;
    /** Bekleyen en eski başvurunun tarihi; bekleyen yoksa `null`. */
    oldestPendingAppliedAt: string | null;
  } | null;
  upcomingEvents:
    | { slug: string; title: string; startsAt: string; status: EventStatus }[]
    | null;
}
