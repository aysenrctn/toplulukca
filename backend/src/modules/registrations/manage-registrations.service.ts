import { HttpStatus, Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { DataSource } from 'typeorm';
import { AppException, notFound } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import {
  type PageQuery,
  paginate,
  skipTake,
} from '../../common/utils/paginate.js';
import { TURKISH_COLLATION } from '../../common/utils/turkish-collation.js';
import { Event, EventStatus } from '../events/entities/event.entity.js';
import { isAttendanceOpen } from './attendance-window.js';
import {
  type AttendanceCounts,
  type EventRegistrationListResponse,
  type EventRegistrationResponse,
  toEventRegistrationResponse,
} from './dto/registration-responses.dto.js';
import {
  EventRegistration,
  RegistrationStatus,
} from './entities/event-registration.entity.js';

/**
 * Kayıt listesi ve katılım (plan 7.8, US-09). Topluluk, etkinlik ve kayıt kimlikleri
 * zincir olarak denetlenir; halkalardan biri tutmazsa hangisinin tutmadığı söylenmeden 404.
 */
@Injectable()
export class ManageRegistrationsService {
  constructor(private readonly dataSource: DataSource) {}

  /** Aktif kayıtlar, ada göre (Türkçe alfabe). İptal edilen kayıtlar listede yer almaz. */
  async findPage(
    communityId: string,
    eventId: string,
    query: PageQuery,
  ): Promise<EventRegistrationListResponse> {
    const exists =
      isUUID(eventId) &&
      (await this.dataSource
        .getRepository(Event)
        .existsBy({ id: eventId, communityId }));
    if (!exists) throw notFound('Etkinlik bulunamadı.');

    const { skip, take } = skipTake(query);
    const [registrations, counts] = await Promise.all([
      this.dataSource
        .getRepository(EventRegistration)
        .createQueryBuilder('registration')
        .innerJoin('registration.user', 'attendee')
        .select([
          'registration.id',
          'registration.createdAt',
          'registration.attended',
          'attendee.id',
          'attendee.fullName',
        ])
        .where('registration.eventId = :eventId', { eventId })
        .andWhere('registration.status = :status', {
          status: RegistrationStatus.Registered,
        })
        .orderBy(`attendee.fullName COLLATE "${TURKISH_COLLATION}"`, 'ASC')
        .addOrderBy('registration.id', 'ASC')
        .offset(skip)
        .limit(take)
        .getMany(),
      this.countAttendance(eventId),
    ]);

    return {
      ...paginate(
        registrations.map(toEventRegistrationResponse),
        counts.registered,
        query,
      ),
      counts,
    };
  }

  /**
   * Katılımı işaretler, düzeltir ya da işareti kaldırır (`null`). Kayıt satırı kilitlenir:
   * kişi aynı anda kaydını iptal ederse iptal edilmiş kayıtta işaret kalmaz.
   */
  async markAttendance(
    communityId: string,
    eventId: string,
    registrationId: string,
    adminId: string,
    attended: boolean | null,
  ): Promise<EventRegistrationResponse> {
    if (!isUUID(eventId) || !isUUID(registrationId)) throw missing();

    return this.dataSource.transaction(async (tx) => {
      const registration = await tx
        .createQueryBuilder(EventRegistration, 'registration')
        .innerJoinAndSelect('registration.event', 'event')
        .innerJoinAndSelect('registration.user', 'attendee')
        .where('registration.id = :registrationId', { registrationId })
        .andWhere('registration.eventId = :eventId', { eventId })
        .andWhere('event.communityId = :communityId', { communityId })
        .setLock('for_no_key_update', undefined, ['registration'])
        .getOne();
      if (!registration) throw missing();

      if (registration.status !== RegistrationStatus.Registered) {
        throw new AppException(
          ErrorCode.RegistrationNotActive,
          'Bu kişi kaydını iptal etmiş; katılımı işaretlenemez.',
          HttpStatus.CONFLICT,
        );
      }
      const now = new Date();
      assertAttendanceOpen(registration.event as Event, now);

      const marked = attended !== null;
      const change = {
        attended,
        attendanceMarkedById: marked ? adminId : null,
        attendanceMarkedAt: marked ? now : null,
      };
      await tx.update(EventRegistration, { id: registration.id }, change);
      return toEventRegistrationResponse(Object.assign(registration, change));
    });
  }

  private async countAttendance(eventId: string): Promise<AttendanceCounts> {
    const [counts] = await this.dataSource.query<AttendanceCounts[]>(
      `SELECT count(*)::int AS registered,
              count(*) FILTER (WHERE attended)::int AS attended,
              count(*) FILTER (WHERE NOT attended)::int AS "notAttended",
              count(*) FILTER (WHERE attended IS NULL)::int AS unmarked
       FROM event_registrations
       WHERE event_id = $1 AND status = $2`,
      [eventId, RegistrationStatus.Registered],
    );
    return counts;
  }
}

const missing = () => notFound('Kayıt bulunamadı.');

function assertAttendanceOpen(event: Event, now: Date): void {
  let message: string | null = null;
  if (event.status !== EventStatus.Published) {
    message = 'Etkinlik iptal edildiği için yoklama alınamaz.';
  } else if (!isAttendanceOpen(event.startsAt, now)) {
    message = 'Yoklama etkinlik günü açılır.';
  }
  if (message) {
    throw new AppException(
      ErrorCode.AttendanceNotOpen,
      message,
      HttpStatus.CONFLICT,
    );
  }
}
