import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { eventLink } from '../../config/app-links.js';
import type { EnvironmentVariables } from '../../config/env.validation.js';
import { MAX_PAGE_SIZE } from '../../common/dto/pagination-query.dto.js';
import { AppException, notFound } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { containsPattern } from '../../common/utils/like-pattern.js';
import { normalizeSearch } from '../../common/utils/normalize-search.js';
import {
  type Paginated,
  paginate,
  skipTake,
} from '../../common/utils/paginate.js';
import { isSlug } from '../../common/utils/slugify.js';
import type { BrandColor } from '../communities/brand-colors.js';
import { Community } from '../communities/entities/community.entity.js';
import {
  type ViewerMembershipState,
  MembershipsService,
} from '../memberships/memberships.service.js';
import {
  EventRegistration,
  RegistrationStatus,
} from '../registrations/entities/event-registration.entity.js';
import type { User } from '../users/entities/user.entity.js';
import type {
  CommunityEventsQueryDto,
  EventListQueryDto,
} from './dto/event-query.dto.js';
import {
  type EventListItemResponse,
  type EventResponse,
  remainingSpots,
} from './dto/event-responses.dto.js';
import {
  Event,
  EventLocationType,
  EventRegistrationRule,
  EventStatus,
} from './entities/event.entity.js';
import {
  isApprovedMember,
  registrationBlockedReason,
  visibleLocationText,
  visibleOnlineUrl,
} from './event-visibility.js';
import { buildIcs, icsSequence } from './ics.js';

/** Ajanda kipinde en uzun aralık (plan 7.7). */
const AGENDA_MAX_DAYS = 31;
const DAY_MS = 24 * 60 * 60 * 1000;

interface EventListRow {
  id: string;
  community_id: string;
  slug: string;
  title: string;
  starts_at: Date;
  ends_at: Date;
  location_type: EventLocationType;
  location_text: string | null;
  registration_rule: EventRegistrationRule;
  registration_deadline: Date | null;
  status: EventStatus.Published | EventStatus.Cancelled;
  capacity: number | null;
  registered_count: number;
  community_name: string;
  community_slug: string;
  community_brand_color: BrandColor;
}

/** Bir etkinlikteki aktif kayıt sayısı; liste sorgularında her satır için. */
const REGISTERED_COUNT_SQL = `(
  SELECT count(*)::int FROM event_registrations r
  WHERE r.event_id = e.id AND r.status = '${RegistrationStatus.Registered}'
)`;

const LIST_COLUMNS = `
  e.id, e.community_id, e.slug, e.title, e.starts_at, e.ends_at, e.location_type,
  e.location_text, e.registration_rule, e.registration_deadline, e.status,
  e.capacity,
  ${REGISTERED_COUNT_SQL} AS registered_count,
  c.name AS community_name, c.slug AS community_slug,
  c.brand_color AS community_brand_color`;

/**
 * Herkese açık etkinlik uçları (plan 7.7): keşif, ajanda, topluluğun etkinlikleri,
 * etkinlik sayfası ve takvim dosyası. Taslaklar ve pasif toplulukların etkinlikleri
 * burada hiç görünmez.
 */
@Injectable()
export class EventsService {
  private readonly appUrl: string;

  constructor(
    private readonly dataSource: DataSource,
    private readonly memberships: MembershipsService,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.appUrl = config.get('APP_URL', { infer: true });
  }

  /**
   * `GET /events`. `from`/`to` yoksa keşif: yaklaşan, yayımlanmış etkinlikler. İkisi
   * birlikte verilirse ajanda: aralıktaki yayımlanmış ve iptal edilmiş etkinlikler.
   */
  async findPage(
    query: EventListQueryDto,
    user: User | null,
  ): Promise<Paginated<EventListItemResponse>> {
    const now = new Date();
    const agenda = this.agendaRange(query);
    if (!agenda && query.limit > MAX_PAGE_SIZE) {
      throw new AppException(
        ErrorCode.ValidationError,
        'Gönderilen bilgiler geçersiz.',
        HttpStatus.BAD_REQUEST,
        [
          {
            field: 'limit',
            message: `Sayfa boyutu en fazla ${MAX_PAGE_SIZE} olabilir.`,
          },
        ],
      );
    }

    const needle = normalizeSearch(query.q ?? '');
    const params: unknown[] = [
      needle ? containsPattern(needle) : null,
      query.city ?? null,
    ];
    let where = `c.is_active
      AND ($1::text IS NULL OR e.search_text LIKE $1)
      AND ($2::text IS NULL OR c.city = $2)`;
    if (agenda) {
      params.push(agenda.from, agenda.to);
      where += `
      AND e.status IN ('${EventStatus.Published}', '${EventStatus.Cancelled}')
      AND e.starts_at >= $3 AND e.starts_at < $4`;
    } else {
      params.push(now);
      where += `
      AND e.status = '${EventStatus.Published}'
      AND e.starts_at > $3`;
    }

    return this.listPage(
      where,
      params,
      'e.starts_at ASC, e.id ASC',
      query,
      user,
    );
  }

  /** `GET /communities/:slug/events?when=upcoming|past`: iptal edilenler dahil. */
  async findCommunityEvents(
    communitySlug: string,
    query: CommunityEventsQueryDto,
    user: User | null,
  ): Promise<Paginated<EventListItemResponse>> {
    const community = isSlug(communitySlug)
      ? await this.dataSource
          .getRepository(Community)
          .findOneBy({ slug: communitySlug, isActive: true })
      : null;
    if (!community) throw notFound();

    const upcoming = query.when === 'upcoming';
    const where = `c.is_active AND e.community_id = $1
      AND e.status IN ('${EventStatus.Published}', '${EventStatus.Cancelled}')
      AND e.starts_at ${upcoming ? '>' : '<='} $2`;
    return this.listPage(
      where,
      [community.id, new Date()],
      upcoming ? 'e.starts_at ASC, e.id ASC' : 'e.starts_at DESC, e.id DESC',
      query,
      user,
    );
  }

  /** `GET /events/:slug`: etkinlik sayfası ve kişinin kayıt durumu (plan 14.2). */
  async findOne(slug: string, user: User | null): Promise<EventResponse> {
    const event = await this.findPublicBySlug(slug);
    const [registeredCount, membership, isRegistered] = await Promise.all([
      this.countRegistered(event.id),
      user ? this.memberships.getViewerState(user.id, event.communityId) : null,
      user ? this.isRegistered(user.id, event.id) : false,
    ]);
    const now = new Date();
    const spots = remainingSpots(event.capacity, registeredCount);
    const community = event.community as Community;

    const blockedReason = registrationBlockedReason({
      event,
      remainingSpots: spots,
      viewer: user
        ? {
            emailVerified: user.emailVerifiedAt !== null,
            isMember: isApprovedMember(membership),
            isRegistered,
          }
        : null,
      now,
    });

    return {
      slug: event.slug,
      title: event.title,
      description: event.description,
      bring: event.bring,
      program: event.program,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      locationType: event.locationType,
      locationText: visibleLocationText(event, membership, isRegistered),
      onlineUrl: visibleOnlineUrl(event, membership, isRegistered),
      registrationRule: event.registrationRule,
      registrationDeadline: event.registrationDeadline,
      status: event.status as EventStatus.Published | EventStatus.Cancelled,
      cancelledAt: event.cancelledAt,
      cancelReason: event.cancelReason,
      remainingSpots: spots,
      community: {
        name: community.name,
        slug: community.slug,
        brandColor: community.brandColor,
      },
      viewer: {
        registrationStatus: isRegistered ? 'REGISTERED' : 'NONE',
        canRegister: blockedReason === null,
        blockedReason,
      },
    };
  }

  /**
   * `GET /events/:slug/calendar.ics` (plan 7.7). Dosya herkese açıktır ve kişiye göre
   * değişmez: üyeye özel etkinliğin yeri ve çevrim içi bağlantı hiç yazılmaz.
   */
  async buildCalendarFile(
    slug: string,
  ): Promise<{ filename: string; body: string }> {
    const event = await this.findPublicBySlug(slug);
    const url = eventLink(this.appUrl, event.slug);

    let location: string | null;
    if (event.locationType === EventLocationType.Online) {
      location = `Çevrim içi – ${url}`;
    } else {
      location = visibleLocationText(event, null, false);
    }

    return {
      filename: `${event.slug}.ics`,
      body: buildIcs({
        uid: `${event.id}@toplulukca`,
        stamp: event.updatedAt,
        sequence: icsSequence(event.updatedAt),
        startsAt: event.startsAt,
        endsAt: event.endsAt,
        summary: event.title,
        description: event.description,
        location,
        url,
        cancelled: event.status === EventStatus.Cancelled,
      }),
    };
  }

  /** Yayımlanmış ya da iptal edilmiş, topluluğu aktif etkinlik; değilse 404. */
  private async findPublicBySlug(slug: string): Promise<Event> {
    const event = isSlug(slug)
      ? await this.dataSource.getRepository(Event).findOne({
          where: { slug, community: { isActive: true } },
          relations: { community: true },
        })
      : null;
    if (!event || event.status === EventStatus.Draft) throw notFound();
    return event;
  }

  /** Ajanda aralığı; ikisi de yoksa `null`. Yalnızca biri ya da hatalı aralık 400. */
  private agendaRange(
    query: EventListQueryDto,
  ): { from: Date; to: Date } | null {
    const { from, to } = query;
    if (!from && !to) return null;
    if (
      !from ||
      !to ||
      to <= from ||
      to.getTime() - from.getTime() > AGENDA_MAX_DAYS * DAY_MS
    ) {
      throw new AppException(
        ErrorCode.InvalidDateRange,
        `Tarih aralığı için from ve to birlikte verilmeli; to, from'dan sonra olmalı ve aralık en fazla ${AGENDA_MAX_DAYS} gün olabilir.`,
        HttpStatus.BAD_REQUEST,
      );
    }
    return { from, to };
  }

  /**
   * Liste sayfası. Topluluk bilgisi satırla birlikte gelir; kişinin üyelik ve kayıt
   * durumu sayfadaki bütün etkinlikler için iki toplu sorguyla eklenir (plan 14.3).
   */
  private async listPage(
    where: string,
    params: unknown[],
    orderBy: string,
    page: { page: number; limit: number },
    user: User | null,
  ): Promise<Paginated<EventListItemResponse>> {
    const { skip, take } = skipTake(page);
    const next = params.length;
    const [rows, [{ total }]] = await Promise.all([
      this.dataSource.query<EventListRow[]>(
        `SELECT ${LIST_COLUMNS}
           FROM events e
           JOIN communities c ON c.id = e.community_id
           WHERE ${where}
           ORDER BY ${orderBy}
           LIMIT $${next + 1} OFFSET $${next + 2}`,
        [...params, take, skip],
      ),
      this.dataSource.query<{ total: number }[]>(
        `SELECT count(*)::int AS total
           FROM events e
           JOIN communities c ON c.id = e.community_id
           WHERE ${where}`,
        params,
      ),
    ]);

    const [memberships, registered] = user
      ? await Promise.all([
          this.memberships.getViewerStates(user.id, [
            ...new Set(rows.map((row) => row.community_id)),
          ]),
          this.registeredEventIds(
            user.id,
            rows.map((row) => row.id),
          ),
        ])
      : [new Map<string, ViewerMembershipState>(), new Set<string>()];

    const items = rows.map((row): EventListItemResponse => {
      const membership = user
        ? (memberships.get(row.community_id) ?? null)
        : null;
      return {
        slug: row.slug,
        title: row.title,
        startsAt: row.starts_at,
        endsAt: row.ends_at,
        locationType: row.location_type,
        locationText: visibleLocationText(
          {
            registrationRule: row.registration_rule,
            locationText: row.location_text,
          },
          membership,
          registered.has(row.id),
        ),
        registrationRule: row.registration_rule,
        registrationDeadline: row.registration_deadline,
        status: row.status,
        remainingSpots: remainingSpots(row.capacity, row.registered_count),
        community: {
          name: row.community_name,
          slug: row.community_slug,
          brandColor: row.community_brand_color,
        },
        viewer: user
          ? {
              membershipStatus: membership?.membershipStatus ?? 'NONE',
              registrationStatus: registered.has(row.id)
                ? 'REGISTERED'
                : 'NONE',
            }
          : null,
      };
    });
    return paginate(items, total, page);
  }

  private countRegistered(eventId: string): Promise<number> {
    return this.dataSource.getRepository(EventRegistration).countBy({
      eventId,
      status: RegistrationStatus.Registered,
    });
  }

  private async isRegistered(
    userId: string,
    eventId: string,
  ): Promise<boolean> {
    const ids = await this.registeredEventIds(userId, [eventId]);
    return ids.has(eventId);
  }

  private async registeredEventIds(
    userId: string,
    eventIds: string[],
  ): Promise<Set<string>> {
    if (eventIds.length === 0) return new Set();
    const rows = await this.dataSource.query<{ event_id: string }[]>(
      `SELECT event_id FROM event_registrations
         WHERE user_id = $1 AND event_id = ANY($2::uuid[]) AND status = $3`,
      [userId, eventIds, RegistrationStatus.Registered],
    );
    return new Set(rows.map((row) => row.event_id));
  }
}
