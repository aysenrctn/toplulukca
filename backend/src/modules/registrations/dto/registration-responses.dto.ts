import type { Paginated } from '../../../common/utils/paginate.js';
import type { EventCommunityResponse } from '../../events/dto/event-responses.dto.js';
import type {
  EventLocationType,
  EventStatus,
} from '../../events/entities/event.entity.js';
import type { EventRegistration } from '../entities/event-registration.entity.js';

/** `GET /me/registrations` öğesi (plan 7.8, 14.3): kişinin kayıtlı olduğu etkinlik. */
export interface MyRegistrationResponse {
  slug: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  locationType: EventLocationType;
  /** Kişi kayıtlı olduğu için üyelere özel etkinlikte de dolu döner (karar #4). */
  locationText: string | null;
  registrationDeadline: Date | null;
  /** Etkinlik iptal edilirse kayıt listede kalır, durum buradan okunur (US-08). */
  status: EventStatus.Published | EventStatus.Cancelled;
  registeredAt: Date;
  community: EventCommunityResponse & {
    /** Pasif topluluğun ve etkinliklerinin sayfası 404 döner; arayüz bağlantı vermez. */
    isActive: boolean;
  };
}

/**
 * Yönetim panelindeki kayıt. Kişinin yalnızca adı görünür; e-posta ve telefon yer almaz
 * (karar #6). `id` kayıt kimliğidir, katılım işaretlerken yolda kullanılır.
 */
export interface EventRegistrationResponse {
  id: string;
  fullName: string;
  registeredAt: Date;
  /** `null` = işaretlenmedi. */
  attended: boolean | null;
}

/** Sayılar sayfaya değil, etkinliğin bütün aktif kayıtlarına aittir. */
export interface AttendanceCounts {
  registered: number;
  attended: number;
  notAttended: number;
  unmarked: number;
}

export interface EventRegistrationListResponse extends Paginated<EventRegistrationResponse> {
  counts: AttendanceCounts;
}

export function toEventRegistrationResponse(
  registration: EventRegistration,
): EventRegistrationResponse {
  return {
    id: registration.id,
    fullName: registration.user?.fullName ?? '',
    registeredAt: registration.createdAt,
    attended: registration.attended,
  };
}
