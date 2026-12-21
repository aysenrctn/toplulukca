import { MembershipRole } from '../memberships/entities/membership.entity.js';
import type { ViewerMembershipState } from '../memberships/memberships.service.js';
import {
  type Event,
  EventRegistrationRule,
  EventStatus,
} from './entities/event.entity.js';
import type { RegistrationBlockedReason } from './dto/event-responses.dto.js';

/**
 * Etkinlik alanlarını kimin görebileceği ve kayıt düğmesinin durumu (plan 7.7, 14.2).
 * Gizleme frontend'e bırakılmaz: gizli alan yanıta hiç yazılmaz.
 */

type EventRules = Pick<
  Event,
  'status' | 'startsAt' | 'registrationDeadline' | 'registrationRule'
>;

/** Topluluğun onaylı üyesi (yöneticiler dahil) mi? */
export const isApprovedMember = (
  membership: Pick<ViewerMembershipState, 'membershipStatus'> | null,
): boolean => membership?.membershipStatus === 'APPROVED';

/**
 * `MEMBERS_ONLY` etkinliğin yeri yalnızca topluluğun onaylı üyelerine ve etkinliğe
 * kayıtlı kişiye görünür (karar #4). Açık etkinlik sonradan `MEMBERS_ONLY` yapılırsa
 * üye olmayan kayıtlı kişi nereye gideceğini görmeye devam eder.
 */
export function visibleLocationText(
  event: Pick<Event, 'registrationRule' | 'locationText'>,
  membership: Pick<ViewerMembershipState, 'membershipStatus'> | null,
  isRegistered: boolean,
): string | null {
  if (event.registrationRule === EventRegistrationRule.Open) {
    return event.locationText;
  }
  return isRegistered || isApprovedMember(membership)
    ? event.locationText
    : null;
}

/** Çevrim içi bağlantı yalnızca kayıtlı kullanıcıya ve topluluğun yöneticisine görünür. */
export function visibleOnlineUrl(
  event: Pick<Event, 'onlineUrl'>,
  membership: Pick<ViewerMembershipState, 'membershipStatus' | 'role'> | null,
  isRegistered: boolean,
): string | null {
  const isAdmin =
    isApprovedMember(membership) && membership?.role === MembershipRole.Admin;
  return isRegistered || isAdmin ? event.onlineUrl : null;
}

/** Kayıt açık mı (plan 7.7): başlamadı ve son kayıt anı geçmedi (o an dahil). */
export function isRegistrationOpen(event: EventRules, now: Date): boolean {
  return (
    now < event.startsAt &&
    (event.registrationDeadline === null || now <= event.registrationDeadline)
  );
}

export interface RegistrationBlockInput {
  event: EventRules;
  remainingSpots: number | null;
  /** Oturum yoksa `null`. */
  viewer: {
    emailVerified: boolean;
    isMember: boolean;
    isRegistered: boolean;
  } | null;
  now: Date;
}

/**
 * Kayıt düğmesi neden kapalı? Önce etkinliğin kendi durumu, sonra kişinin durumu.
 * `null` = kayıt olabilir.
 */
export function registrationBlockedReason({
  event,
  remainingSpots,
  viewer,
  now,
}: RegistrationBlockInput): RegistrationBlockedReason | null {
  if (event.status === EventStatus.Cancelled) return 'EVENT_CANCELLED';
  if (event.startsAt <= now) return 'EVENT_PAST';
  if (!isRegistrationOpen(event, now)) return 'REGISTRATION_CLOSED';
  if (!viewer) return 'LOGIN_REQUIRED';
  if (viewer.isRegistered) return 'ALREADY_REGISTERED';
  if (!viewer.emailVerified) return 'EMAIL_NOT_VERIFIED';
  if (
    event.registrationRule === EventRegistrationRule.MembersOnly &&
    !viewer.isMember
  ) {
    return 'MEMBERS_ONLY';
  }
  if (remainingSpots === 0) return 'EVENT_FULL';
  return null;
}
