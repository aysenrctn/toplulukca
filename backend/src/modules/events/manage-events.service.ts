import { randomInt } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { DataSource, type EntityManager, In } from 'typeorm';
import { AppException, notFound } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { isUniqueViolation } from '../../common/utils/db-errors.js';
import { normalizeSearch } from '../../common/utils/normalize-search.js';
import {
  type Paginated,
  paginate,
  skipTake,
} from '../../common/utils/paginate.js';
import { slugify } from '../../common/utils/slugify.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import {
  EventRegistration,
  RegistrationStatus,
} from '../registrations/entities/event-registration.entity.js';
import type { PageQuery } from '../../common/utils/paginate.js';
import {
  type ManagedEventResponse,
  toManagedEventResponse,
} from './dto/event-responses.dto.js';
import type {
  CancelEventDto,
  CreateEventDto,
  UpdateEventDto,
} from './dto/event-write.dto.js';
import {
  Event,
  EventLocationType,
  EventStatus,
} from './entities/event.entity.js';

const SLUG_BASE_MAX_LENGTH = 60;
const SLUG_SUFFIX_LENGTH = 4;
const SLUG_SUFFIX_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const SLUG_ATTEMPTS = 5;

/** Değişince kayıtlılara `EVENT_UPDATED` bildirimi giden alanlar: tarih, saat ve yer. */
const SCHEDULE_FIELDS = [
  'startsAt',
  'endsAt',
  'locationType',
  'locationText',
  'onlineUrl',
] as const;

/**
 * Topluluğun etkinlik yönetimi (plan 7.7). Her işlem etkinliği `id` **ve** topluluk
 * kimliğiyle arar: başka topluluğun etkinliği, var olmayan etkinlikle aynı 404'ü verir.
 *
 * Güncelleme, yayımlama ve iptal etkinlik satırını `FOR NO KEY UPDATE` ile kilitler.
 * Kayıt da aynı satırı aynı kilitle alır; böylece kontenjan düşürülürken araya kayıt
 * giremez (`CAPACITY_BELOW_REGISTRATIONS`), iptal edilirken yeni kayıt açılamaz.
 */
@Injectable()
export class ManageEventsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly notifications: NotificationsService,
  ) {}

  /** Taslaklar dahil bütün etkinlikler, en yeni tarih önce. */
  async findPage(
    communityId: string,
    query: PageQuery,
  ): Promise<Paginated<ManagedEventResponse>> {
    const [events, total] = await this.dataSource
      .getRepository(Event)
      .findAndCount({
        where: { communityId },
        order: { startsAt: 'DESC', id: 'DESC' },
        ...skipTake(query),
      });
    const counts = await this.countRegistered(
      this.dataSource.manager,
      events.map((event) => event.id),
    );
    return paginate(
      events.map((event) =>
        toManagedEventResponse(event, counts.get(event.id) ?? 0),
      ),
      total,
      query,
    );
  }

  async findOne(
    communityId: string,
    eventId: string,
  ): Promise<ManagedEventResponse> {
    const event = await this.findOwned(
      this.dataSource.manager,
      communityId,
      eventId,
    );
    return this.toResponse(this.dataSource.manager, event);
  }

  /** Taslak (varsayılan) ya da hemen yayımlanmış etkinlik oluşturur. */
  async create(
    communityId: string,
    dto: CreateEventDto,
  ): Promise<ManagedEventResponse> {
    const event = this.dataSource.getRepository(Event).create({
      communityId,
      title: dto.title,
      description: dto.description,
      bring: dto.bring ?? null,
      program: dto.program ?? null,
      startsAt: dto.startsAt,
      endsAt: dto.endsAt,
      locationType: dto.locationType,
      locationText: dto.locationText ?? null,
      onlineUrl: dto.onlineUrl ?? null,
      capacity: dto.capacity ?? null,
      registrationRule: dto.registrationRule,
      registrationDeadline: dto.registrationDeadline ?? null,
      status: dto.status,
      searchText: normalizeSearch(dto.title),
    });
    normalizeLocation(event);
    const now = new Date();
    assertDates(event, now);
    if (event.status === EventStatus.Published) {
      assertPublishable(event, now);
    }

    const saved = await this.insertWithUniqueSlug(event);
    return toManagedEventResponse(saved, 0);
  }

  /**
   * Yalnızca gönderilen alanlar değişir. Yayımlanmış etkinlikte tarih, saat ya da yer
   * değişirse kayıtlı herkese `EVENT_UPDATED` bildirimi aynı transaction'da yazılır;
   * başlık, açıklama, program ya da kontenjan değişikliği bildirim üretmez. Slug değişmez.
   */
  async update(
    communityId: string,
    eventId: string,
    dto: UpdateEventDto,
  ): Promise<ManagedEventResponse> {
    return this.dataSource.transaction(async (tx) => {
      const event = await this.findOwned(tx, communityId, eventId, true);
      const now = new Date();
      assertEditable(event, now);

      const before = scheduleOf(event);
      // DTO sınıfı gönderilmeyen alanları da `undefined` olarak taşır; onlar atlanır.
      const sent = Object.fromEntries(
        Object.entries(dto).filter(([, value]) => value !== undefined),
      ) as Partial<Event>;
      Object.assign(event, sent);
      if (sent.title !== undefined) {
        event.searchText = normalizeSearch(event.title);
      }
      normalizeLocation(event);
      assertDates(event, now);

      const registeredCount = await this.countActive(tx, event.id);
      if (event.capacity !== null && event.capacity < registeredCount) {
        throw new AppException(
          ErrorCode.CapacityBelowRegistrations,
          `Kontenjan, kayıtlı kişi sayısının (${registeredCount}) altına düşürülemez.`,
          HttpStatus.CONFLICT,
        );
      }

      const saved = await tx.save(event);
      if (
        saved.status === EventStatus.Published &&
        scheduleChanged(before, scheduleOf(saved))
      ) {
        await this.notifications.notifyEventUpdated(tx, { eventId: saved.id });
      }
      return toManagedEventResponse(saved, registeredCount);
    });
  }

  /** Taslağı yayımlar. Zaten yayımlanmışsa değişiklik yapmadan döner. */
  async publish(
    communityId: string,
    eventId: string,
  ): Promise<ManagedEventResponse> {
    return this.dataSource.transaction(async (tx) => {
      const event = await this.findOwned(tx, communityId, eventId, true);
      if (event.status === EventStatus.Published) {
        return this.toResponse(tx, event);
      }
      const now = new Date();
      assertEditable(event, now);
      // Tarihi geçmiş taslak önce düzeltilir: yayımlanınca kimse kayıt olamazdı.
      assertDates(event, now);
      assertPublishable(event, now);

      event.status = EventStatus.Published;
      return this.toResponse(tx, await tx.save(event));
    });
  }

  /**
   * Yayımlanmış etkinliği iptal eder (US-07). Etkinlik silinmez; kayıtlara dokunulmaz,
   * kayıtlı herkese `EVENT_CANCELLED` bildirimi aynı transaction'da yazılır. Gerekçe
   * etkinlik sayfasında görünür, e-postaya yazılmaz (karar, 16 Aralık 2026).
   * Zaten iptal edilmişse değişiklik yapmadan döner; bildirim ikinci kez gitmez.
   */
  async cancel(
    communityId: string,
    eventId: string,
    dto: CancelEventDto,
  ): Promise<ManagedEventResponse> {
    return this.dataSource.transaction(async (tx) => {
      const event = await this.findOwned(tx, communityId, eventId, true);
      if (event.status === EventStatus.Cancelled) {
        return this.toResponse(tx, event);
      }
      if (event.status === EventStatus.Draft) {
        throw new AppException(
          ErrorCode.EventNotEditable,
          'Taslak etkinlik iptal edilemez; yayımlanmadığı için zaten kimse görmüyor.',
          HttpStatus.CONFLICT,
        );
      }
      assertEditable(event, new Date());

      event.status = EventStatus.Cancelled;
      // Plan 5.6: iptal edilen etkinlikte `cancelled_at` her zaman doludur (veritabanı da denetler).
      event.cancelledAt = new Date();
      event.cancelReason = dto.reason || null;
      const saved = await tx.save(event);
      await this.notifications.notifyEventCancelled(tx, { eventId: saved.id });
      return this.toResponse(tx, saved);
    });
  }

  /** Etkinlik bu topluluğun mu? Değilse ya da kimlik biçimi hatalıysa 404. */
  private async findOwned(
    manager: EntityManager,
    communityId: string,
    eventId: string,
    lock = false,
  ): Promise<Event> {
    const event = isUUID(eventId)
      ? await manager.findOne(Event, {
          where: { id: eventId, communityId },
          ...(lock ? { lock: { mode: 'for_no_key_update' as const } } : {}),
        })
      : null;
    if (!event) throw notFound('Etkinlik bulunamadı.');
    return event;
  }

  private async toResponse(
    manager: EntityManager,
    event: Event,
  ): Promise<ManagedEventResponse> {
    return toManagedEventResponse(
      event,
      await this.countActive(manager, event.id),
    );
  }

  private countActive(
    manager: EntityManager,
    eventId: string,
  ): Promise<number> {
    return manager.countBy(EventRegistration, {
      eventId,
      status: RegistrationStatus.Registered,
    });
  }

  /** Sayfadaki etkinliklerin kayıt sayıları, tek sorguda. */
  private async countRegistered(
    manager: EntityManager,
    eventIds: string[],
  ): Promise<Map<string, number>> {
    if (eventIds.length === 0) return new Map();
    const rows = await manager
      .createQueryBuilder(EventRegistration, 'r')
      .select('r.eventId', 'eventId')
      .addSelect('count(*)::int', 'count')
      .where({ eventId: In(eventIds), status: RegistrationStatus.Registered })
      .groupBy('r.eventId')
      .getRawMany<{ eventId: string; count: number }>();
    return new Map(rows.map((row) => [row.eventId, row.count]));
  }

  /**
   * Slug = başlık + kısa rastgele ek (plan 5.6). Aynı slug varsa (çok düşük olasılık)
   * yeni ekle tekrar denenir; veritabanının benzersizlik kısıtı son sözü söyler.
   */
  private async insertWithUniqueSlug(event: Event): Promise<Event> {
    const base =
      slugify(event.title).slice(0, SLUG_BASE_MAX_LENGTH).replace(/-+$/, '') ||
      'etkinlik';
    for (let attempt = 1; ; attempt++) {
      event.slug = `${base}-${randomSuffix()}`;
      try {
        return await this.dataSource.getRepository(Event).save(event);
      } catch (error) {
        if (
          attempt < SLUG_ATTEMPTS &&
          isUniqueViolation(error, 'UQ_events_slug')
        ) {
          continue;
        }
        throw error;
      }
    }
  }
}

function randomSuffix(): string {
  return Array.from(
    { length: SLUG_SUFFIX_LENGTH },
    () => SLUG_SUFFIX_ALPHABET[randomInt(SLUG_SUFFIX_ALPHABET.length)],
  ).join('');
}

/**
 * İptal edilmiş ya da başlamış yayımlanmış etkinlik değiştirilemez (plan 7.7). Taslak
 * hariç: başlangıcı geçmiş taslak yeni tarihle düzeltilebilir; yeni tarihin gelecekte
 * olmasını `assertDates` denetler.
 */
function assertEditable(event: Event, now: Date): void {
  if (event.status === EventStatus.Cancelled) {
    throw new AppException(
      ErrorCode.EventNotEditable,
      'İptal edilmiş etkinlik değiştirilemez.',
      HttpStatus.CONFLICT,
    );
  }
  if (event.status === EventStatus.Published && event.startsAt <= now) {
    throw new AppException(
      ErrorCode.EventNotEditable,
      'Başlamış ya da geçmiş etkinlik değiştirilemez.',
      HttpStatus.CONFLICT,
    );
  }
}

/** Plan 7.7 tarih sınırları; aksi `400 INVALID_DATE_RANGE`. */
function assertDates(event: Event, now: Date): void {
  const invalid = (message: string) =>
    new AppException(
      ErrorCode.InvalidDateRange,
      message,
      HttpStatus.BAD_REQUEST,
    );
  if (event.startsAt <= now) {
    throw invalid('Etkinliğin başlangıcı gelecekte olmalı.');
  }
  if (event.endsAt <= event.startsAt) {
    throw invalid('Etkinliğin bitişi başlangıcından sonra olmalı.');
  }
  if (
    event.registrationDeadline !== null &&
    event.registrationDeadline > event.startsAt
  ) {
    throw invalid('Son kayıt tarihi etkinliğin başlangıcından sonra olamaz.');
  }
}

/** Son kayıt anı geçmişse etkinlik yayımlanamaz: sayfası baştan "kayıt kapalı" olurdu. */
function assertPublishable(event: Event, now: Date): void {
  if (event.registrationDeadline !== null && event.registrationDeadline < now) {
    throw new AppException(
      ErrorCode.InvalidDateRange,
      'Son kayıt tarihi geçmiş; yayımlamadan önce düzelt.',
      HttpStatus.BAD_REQUEST,
    );
  }
}

/**
 * Yüz yüze etkinlikte yer, çevrim içi etkinlikte bağlantı zorunludur. Diğer tür alanı
 * boşaltılır: türü değiştirilen etkinlikte eski adres ya da bağlantı kalmaz.
 */
function normalizeLocation(event: Event): void {
  if (event.locationType === EventLocationType.InPerson) {
    event.onlineUrl = null;
    if (!event.locationText) {
      throw missingField('locationText', 'Yüz yüze etkinliğin yerini yaz.');
    }
  } else {
    event.locationText = null;
    if (!event.onlineUrl) {
      throw missingField(
        'onlineUrl',
        'Çevrim içi etkinliğin bağlantısını yaz.',
      );
    }
  }
}

function missingField(field: string, message: string): AppException {
  return new AppException(
    ErrorCode.ValidationError,
    'Gönderilen bilgiler geçersiz.',
    HttpStatus.BAD_REQUEST,
    [{ field, message }],
  );
}

type Schedule = Record<(typeof SCHEDULE_FIELDS)[number], unknown>;

function scheduleOf(event: Event): Schedule {
  return {
    startsAt: event.startsAt.getTime(),
    endsAt: event.endsAt.getTime(),
    locationType: event.locationType,
    locationText: event.locationText,
    onlineUrl: event.onlineUrl,
  };
}

function scheduleChanged(before: Schedule, after: Schedule): boolean {
  return SCHEDULE_FIELDS.some((field) => before[field] !== after[field]);
}
