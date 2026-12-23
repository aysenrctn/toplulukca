import { HttpStatus, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AppException, notFound } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import {
  type Paginated,
  paginate,
  skipTake,
} from '../../common/utils/paginate.js';
import { isSlug } from '../../common/utils/slugify.js';
import type { BrandColor } from '../communities/brand-colors.js';
import {
  type RegistrationBlockedReason,
  remainingSpots,
} from '../events/dto/event-responses.dto.js';
import {
  Event,
  type EventLocationType,
  EventStatus,
} from '../events/entities/event.entity.js';
import { registrationBlockedReason } from '../events/event-visibility.js';
import { MembershipsService } from '../memberships/memberships.service.js';
import type { User } from '../users/entities/user.entity.js';
import type { MyRegistrationsQueryDto } from './dto/registration-query.dto.js';
import type { MyRegistrationResponse } from './dto/registration-responses.dto.js';
import {
  EventRegistration,
  RegistrationStatus,
} from './entities/event-registration.entity.js';

interface MyRegistrationRow {
  slug: string;
  title: string;
  starts_at: Date;
  ends_at: Date;
  location_type: EventLocationType;
  location_text: string | null;
  registration_deadline: Date | null;
  status: EventStatus.Published | EventStatus.Cancelled;
  registered_at: Date;
  community_name: string;
  community_slug: string;
  community_brand_color: BrandColor;
  community_is_active: boolean;
}

/**
 * Kullanıcının etkinlik kaydı (plan 7.8). Kayıt ve iptal, etkinlik satırını yönetimle aynı
 * kilitle (`FOR NO KEY UPDATE`) alır: son yer iki kişiye verilemez, iptal edilen etkinliğe
 * kayıt açılamaz, kontenjan kayıtların altına düşürülemez.
 */
@Injectable()
export class RegistrationsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly memberships: MembershipsService,
  ) {}

  /**
   * Oturumdaki kullanıcıyı etkinliğe kaydeder. Kurallar etkinlik sayfasındaki kayıt
   * düğmesiyle aynı fonksiyondan gelir (`registrationBlockedReason`); düğme açık görünüp
   * isteğin başka bir kurala takılması böylece mümkün olmaz.
   */
  async register(user: User, slug: string): Promise<void> {
    if (!user.emailVerifiedAt) throw blocked('EMAIL_NOT_VERIFIED');

    // Taslak ve pasif topluluğun etkinliği, sayfasındaki gibi 404 verir: varlığı sızmaz.
    const found = isSlug(slug)
      ? await this.dataSource.getRepository(Event).findOne({
          select: { id: true, communityId: true, status: true },
          where: { slug, community: { isActive: true } },
        })
      : null;
    if (!found || found.status === EventStatus.Draft) throw eventNotFound();

    // Kilitten önce sorulur: kilit beklerken ikinci bir bağlantı istemek, aynı anda gelen
    // çok sayıda kayıtta bağlantı havuzunu tüketip istekleri birbirine kilitlerdi.
    const isMember = await this.memberships.isApprovedMember(
      user.id,
      found.communityId,
    );

    await this.dataSource.transaction(async (tx) => {
      const event = await tx.findOneOrFail(Event, {
        where: { id: found.id },
        lock: { mode: 'for_no_key_update' },
      });
      const active = {
        eventId: event.id,
        status: RegistrationStatus.Registered,
      };
      const isRegistered = await tx.existsBy(EventRegistration, {
        ...active,
        userId: user.id,
      });
      const registeredCount = await tx.countBy(EventRegistration, active);

      const reason = registrationBlockedReason({
        event,
        remainingSpots: remainingSpots(event.capacity, registeredCount),
        viewer: { emailVerified: true, isMember, isRegistered },
        // Kilit beklenirken geçen süre de sayılsın diye saat kilitten sonra okunur.
        now: new Date(),
      });
      if (reason) throw blocked(reason);

      await tx.insert(EventRegistration, { ...active, userId: user.id });
    });
  }

  /**
   * Kaydını iptal eder; satır silinmez, `CANCELLED` olur ve yeri hemen açılır. Son kayıt
   * tarihi geçse de etkinlik başlayana kadar yapılabilir. Başlamış etkinlikte kayıt
   * kapanır: yoksa gelmeyen kişi kaydını silip katılım listesini bozabilirdi.
   * Topluluk pasifleşse de kişi kaydını iptal edebilir.
   */
  async cancelMine(userId: string, slug: string): Promise<void> {
    if (!isSlug(slug)) throw eventNotFound();

    await this.dataSource.transaction(async (tx) => {
      const event = await tx.findOne(Event, {
        where: { slug },
        lock: { mode: 'for_no_key_update' },
      });
      if (!event || event.status === EventStatus.Draft) throw eventNotFound();

      const mine = {
        eventId: event.id,
        userId,
        status: RegistrationStatus.Registered,
      };
      if (!(await tx.existsBy(EventRegistration, mine))) {
        throw notFound('Bu etkinlikte iptal edilecek bir kaydın yok.');
      }
      if (event.status === EventStatus.Cancelled) {
        throw blocked('EVENT_CANCELLED');
      }
      const now = new Date();
      if (event.startsAt <= now) {
        throw new AppException(
          ErrorCode.RegistrationClosed,
          'Etkinlik başladığı için kaydını iptal edemezsin.',
          HttpStatus.CONFLICT,
        );
      }

      // Etkinlik günü kapıda işaretlenmiş olabilir: iptal edilen kayıtta katılım kalmaz.
      await tx.update(EventRegistration, mine, {
        status: RegistrationStatus.Cancelled,
        cancelledAt: now,
        attended: null,
        attendanceMarkedById: null,
        attendanceMarkedAt: null,
      });
    });
  }

  /**
   * "Hesabım" için aktif kayıtlar. Bitmemiş etkinlik `upcoming`, bitmiş olan `past`:
   * süren etkinlik "sona erdi" diye görünmez, kişi yerini bulabilir. İptal edilen etkinlik
   * de tarihine göre yerinde kalır (US-08).
   */
  async findMine(
    userId: string,
    query: MyRegistrationsQueryDto,
  ): Promise<Paginated<MyRegistrationResponse>> {
    const upcoming = query.when === 'upcoming';
    const { skip, take } = skipTake(query);
    const from = `
      FROM event_registrations r
      JOIN events e ON e.id = r.event_id
      JOIN communities c ON c.id = e.community_id
      WHERE r.user_id = $1 AND r.status = $2
        AND e.ends_at ${upcoming ? '>' : '<='} $3`;
    const params = [userId, RegistrationStatus.Registered, new Date()];
    const direction = upcoming ? 'ASC' : 'DESC';

    const [rows, [{ total }]] = await Promise.all([
      this.dataSource.query<MyRegistrationRow[]>(
        `SELECT e.slug, e.title, e.starts_at, e.ends_at, e.location_type,
                e.location_text, e.registration_deadline, e.status,
                r.created_at AS registered_at, c.name AS community_name,
                c.slug AS community_slug, c.brand_color AS community_brand_color,
                c.is_active AS community_is_active
         ${from}
         ORDER BY e.starts_at ${direction}, r.id ${direction}
         LIMIT $4 OFFSET $5`,
        [...params, take, skip],
      ),
      this.dataSource.query<{ total: number }[]>(
        `SELECT count(*)::int AS total ${from}`,
        params,
      ),
    ]);

    return paginate(
      rows.map((row) => ({
        slug: row.slug,
        title: row.title,
        startsAt: row.starts_at,
        endsAt: row.ends_at,
        locationType: row.location_type,
        locationText: row.location_text,
        registrationDeadline: row.registration_deadline,
        status: row.status,
        registeredAt: row.registered_at,
        community: {
          name: row.community_name,
          slug: row.community_slug,
          brandColor: row.community_brand_color,
          isActive: row.community_is_active,
        },
      })),
      total,
      query,
    );
  }
}

const eventNotFound = () => notFound('Etkinlik bulunamadı.');

/** Düğmenin kapalı olma nedeni → isteğin hata kodu ve kullanıcıya gösterilen metin. */
const BLOCKED: Record<
  Exclude<RegistrationBlockedReason, 'LOGIN_REQUIRED'>,
  [ErrorCode, string, HttpStatus]
> = {
  EVENT_CANCELLED: [
    ErrorCode.EventNotOpen,
    'Bu etkinlik iptal edildi.',
    HttpStatus.CONFLICT,
  ],
  EVENT_PAST: [
    ErrorCode.RegistrationClosed,
    'Etkinlik başladığı için kayıtlar kapandı.',
    HttpStatus.CONFLICT,
  ],
  REGISTRATION_CLOSED: [
    ErrorCode.RegistrationClosed,
    'Son kayıt tarihi geçti.',
    HttpStatus.CONFLICT,
  ],
  ALREADY_REGISTERED: [
    ErrorCode.AlreadyRegistered,
    'Bu etkinliğe zaten kayıtlısın.',
    HttpStatus.CONFLICT,
  ],
  EMAIL_NOT_VERIFIED: [
    ErrorCode.EmailNotVerified,
    'Kayıt olmak için önce e-posta adresini doğrula.',
    HttpStatus.FORBIDDEN,
  ],
  MEMBERS_ONLY: [
    ErrorCode.MembersOnlyEvent,
    'Bu etkinliğe yalnızca topluluğun üyeleri kayıt olabilir.',
    HttpStatus.FORBIDDEN,
  ],
  EVENT_FULL: [
    ErrorCode.EventFull,
    'Etkinliğin kontenjanı doldu.',
    HttpStatus.CONFLICT,
  ],
};

function blocked(reason: RegistrationBlockedReason): AppException {
  // Uçlar oturum ister; buraya oturumsuz gelinmez.
  if (reason === 'LOGIN_REQUIRED') throw new Error('Oturum yok.');
  return new AppException(...BLOCKED[reason]);
}
