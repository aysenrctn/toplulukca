import type { BrandColor } from '../../communities/brand-colors.js';
import type { ViewerMembershipState } from '../../memberships/memberships.service.js';
import type {
  Event,
  EventLocationType,
  EventRegistrationRule,
  EventStatus,
} from '../entities/event.entity.js';
import type { EventProgramStep } from '../event-program.js';

/**
 * Etkinlik yanıtları (plan 7.7, 14.2, 14.3).
 *
 * Karar (13 Aralık 2026): herkese açık yanıtlarda kontenjan ve kayıtlı kişi sayısı yer
 * almaz; yalnızca kalan yer (`remainingSpots`, sınırsızsa `null`) döner. İkisi birlikte
 * dönseydi katılımcı sayısı hesaplanabilirdi. Yönetim yanıtları ikisini de taşır.
 */

export type RegistrationViewerStatus = 'NONE' | 'REGISTERED';

/** Kayıt düğmesi neden kapalı (plan 14.2). Bilgi amaçlıdır; kural kayıt isteğinde yeniden denetlenir. */
export type RegistrationBlockedReason =
  | 'EVENT_CANCELLED'
  | 'EVENT_PAST'
  | 'REGISTRATION_CLOSED'
  | 'LOGIN_REQUIRED'
  | 'ALREADY_REGISTERED'
  | 'EMAIL_NOT_VERIFIED'
  | 'MEMBERS_ONLY'
  | 'EVENT_FULL';

export interface EventCommunityResponse {
  name: string;
  slug: string;
  brandColor: BrandColor;
}

/** Keşif, ajanda ve topluluğun etkinlik listesi için ortak öğe. */
export interface EventListItemResponse {
  slug: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  locationType: EventLocationType;
  /** `MEMBERS_ONLY` etkinlikte yalnızca topluluğun onaylı üyelerine dolu döner. */
  locationText: string | null;
  registrationRule: EventRegistrationRule;
  /** Bu an geçtiyse listede "Kayıt kapandı" gösterilir; yoksa `null`. */
  registrationDeadline: Date | null;
  status: EventStatus.Published | EventStatus.Cancelled;
  /** Sınırsız etkinlikte `null`. */
  remainingSpots: number | null;
  community: EventCommunityResponse;
  /** Oturum yoksa `null`. */
  viewer: {
    membershipStatus: ViewerMembershipState['membershipStatus'];
    registrationStatus: RegistrationViewerStatus;
  } | null;
}

export interface EventViewerResponse {
  registrationStatus: RegistrationViewerStatus;
  canRegister: boolean;
  /** `canRegister: true` ise `null`. */
  blockedReason: RegistrationBlockedReason | null;
}

/** `GET /events/:slug`. Oturum olmasa da `viewer` döner (`LOGIN_REQUIRED`). */
export interface EventResponse extends Omit<EventListItemResponse, 'viewer'> {
  description: string;
  bring: string | null;
  program: EventProgramStep[] | null;
  /** Yalnızca kayıtlı kullanıcıya ve topluluğun yöneticisine dolu döner. */
  onlineUrl: string | null;
  cancelledAt: Date | null;
  cancelReason: string | null;
  viewer: EventViewerResponse;
}

/** Yönetim paneli: taslaklar dahil, bütün alanlar. */
export interface ManagedEventResponse {
  id: string;
  slug: string;
  title: string;
  description: string;
  bring: string | null;
  program: EventProgramStep[] | null;
  startsAt: Date;
  endsAt: Date;
  locationType: EventLocationType;
  locationText: string | null;
  onlineUrl: string | null;
  capacity: number | null;
  registeredCount: number;
  registrationRule: EventRegistrationRule;
  registrationDeadline: Date | null;
  status: EventStatus;
  cancelledAt: Date | null;
  cancelReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export function toManagedEventResponse(
  event: Event,
  registeredCount: number,
): ManagedEventResponse {
  return {
    id: event.id,
    slug: event.slug,
    title: event.title,
    description: event.description,
    bring: event.bring,
    program: event.program,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    locationType: event.locationType,
    locationText: event.locationText,
    onlineUrl: event.onlineUrl,
    capacity: event.capacity,
    registeredCount,
    registrationRule: event.registrationRule,
    registrationDeadline: event.registrationDeadline,
    status: event.status,
    cancelledAt: event.cancelledAt,
    cancelReason: event.cancelReason,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

/** Sınırsızsa `null`; kontenjan kayıtların altına düşmediği için normalde sıfırın altına inmez. */
export function remainingSpots(
  capacity: number | null,
  registeredCount: number,
): number | null {
  return capacity === null ? null : Math.max(capacity - registeredCount, 0);
}
