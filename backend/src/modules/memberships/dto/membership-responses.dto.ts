import type { Paginated } from '../../../common/utils/paginate.js';
import type { BrandColor } from '../../communities/brand-colors.js';
import type { ApplicationAnswer } from '../application-answer.js';
import type {
  Membership,
  MembershipRole,
  MembershipStatus,
} from '../entities/membership.entity.js';
import type { ViewerMembershipState } from '../memberships.service.js';

/** Plan 14.1: `viewer` bloğunun üyelik kısmı. Başvuru ve geri çekme yanıtı da budur. */
export interface ViewerMembershipResponse {
  membershipStatus: ViewerMembershipState['membershipStatus'];
  role: MembershipRole | null;
  appliedAt: string | null;
}

export function toViewerMembershipResponse(
  state: ViewerMembershipState,
): ViewerMembershipResponse {
  return {
    membershipStatus: state.membershipStatus,
    role: state.role,
    appliedAt: state.appliedAt ? state.appliedAt.toISOString() : null,
  };
}

/** `GET /me/memberships` öğesi (plan 14.3). */
export interface MyMembershipResponse {
  community: {
    name: string;
    slug: string;
    brandColor: BrandColor;
    /** Pasif topluluğun sayfası 404 döner; arayüz bağlantı vermez, "pasif" etiketi gösterir. */
    isActive: boolean;
  };
  status: MembershipStatus;
  /** Yalnızca onaylı üyelikte dolu. */
  role: MembershipRole | null;
  appliedAt: string;
}

/**
 * Yönetim panelindeki üye. E-posta ve telefon yer almaz (karar #6).
 * `id` üyelik kimliğidir; üyeyle ilgili yönetim işlemlerinde yolda kullanılır.
 */
export interface MemberResponse {
  id: string;
  fullName: string;
  role: MembershipRole;
  joinedAt: string;
}

/** Sayılar sayfaya ya da süzgece değil, topluluğun bütün üyelerine aittir. */
export interface MemberCounts {
  /** Yöneticiler dahil. */
  members: number;
  admins: number;
  /** Takvim ayı, Türkiye saatiyle. */
  joinedThisMonth: number;
}

export interface MemberListResponse extends Paginated<MemberResponse> {
  counts: MemberCounts;
}

export function toMemberResponse(membership: Membership): MemberResponse {
  return {
    id: membership.id,
    fullName: membership.user?.fullName ?? '',
    role: membership.role,
    // Platform yöneticisinin atadığı ilk yöneticide karar tarihi yoktur.
    joinedAt: (membership.decidedAt ?? membership.createdAt).toISOString(),
  };
}

/**
 * Yönetim panelindeki başvuru. Başvuranın yalnızca adı ve cevapları görünür;
 * e-posta ve telefon gösterilmez (karar #6).
 */
export interface ApplicationResponse {
  id: string;
  status: MembershipStatus;
  appliedAt: string;
  decidedAt: string | null;
  applicant: { fullName: string };
  answers: ApplicationAnswer[];
}

export function toApplicationResponse(
  membership: Membership,
): ApplicationResponse {
  return {
    id: membership.id,
    status: membership.status,
    appliedAt: membership.createdAt.toISOString(),
    decidedAt: membership.decidedAt ? membership.decidedAt.toISOString() : null,
    applicant: { fullName: membership.user?.fullName ?? '' },
    answers: membership.applicationAnswers.map((item) => ({
      questionId: item.questionId,
      question: item.question,
      answer: item.answer,
    })),
  };
}
