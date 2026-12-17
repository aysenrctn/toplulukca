import { randomUUID } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, MoreThanOrEqual, Repository } from 'typeorm';
import { AppException, notFound } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { containsPattern } from '../../common/utils/like-pattern.js';
import { normalizeSearch } from '../../common/utils/normalize-search.js';
import { skipTake } from '../../common/utils/paginate.js';
import { isSlug } from '../../common/utils/slugify.js';
import { TURKISH_COLLATION } from '../../common/utils/turkish-collation.js';
import { Event, EventStatus } from '../events/entities/event.entity.js';
import { CommunityPermission } from '../memberships/community-permission.js';
import {
  Membership,
  MembershipStatus,
} from '../memberships/entities/membership.entity.js';
import { CATEGORY_KEYS } from '../meta/meta.constants.js';
import type { ApplicationQuestion } from './application-question.js';
import type { BrandColor } from './brand-colors.js';
import type { CommunityListQueryDto } from './dto/community-list-query.dto.js';
import type {
  CategoryCounts,
  CommunityListItemResponse,
  CommunityOverviewResponse,
} from './dto/community-responses.dto.js';
import type {
  ApplicationQuestionDto,
  UpdateCommunityDto,
} from './dto/update-community.dto.js';
import { Community } from './entities/community.entity.js';
import { buildCommunitySearchText } from './search-text.js';

/** Panel özetinde gösterilen yaklaşan etkinlik sayısı. */
const OVERVIEW_EVENT_LIMIT = 5;

interface CommunityListRow {
  id: string;
  slug: string;
  name: string;
  short_description: string;
  city: string;
  category: string;
  brand_color: BrandColor;
  member_count: number;
}

interface CategoryCountRow {
  category: string;
  total: number;
}

/** Keşif listesinin bir sayfası. `viewer` kişiye göre değiştiği için controller ekler. */
export interface CommunityPage {
  items: (Omit<CommunityListItemResponse, 'viewer'> & { id: string })[];
  total: number;
  categoryCounts: CategoryCounts;
}

/** Keşif, topluluk sayfası, panel özeti ve sayfanın düzenlenmesi (plan 7.4). */
@Injectable()
export class CommunitiesService {
  constructor(
    @InjectRepository(Community)
    private readonly communities: Repository<Community>,
    @InjectRepository(Membership)
    private readonly memberships: Repository<Membership>,
    @InjectRepository(Event)
    private readonly events: Repository<Event>,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Keşif listesi (plan 7.4): yalnızca aktif topluluklar, en kalabalık önce; üye sayısı
   * eşitse Türkçe alfabeye göre. Kategori sayıları arama ve şehir süzgecine uyar, seçili
   * kategoriye uymaz. Toplam da o sayılardan çıkar; ayrıca sayım sorgusu atılmaz.
   */
  async findPage(query: CommunityListQueryDto): Promise<CommunityPage> {
    const needle = normalizeSearch(query.q ?? '');
    const filters = [
      needle ? containsPattern(needle) : null,
      query.city ?? null,
    ];
    const matches = `
      c.is_active
      AND ($1::text IS NULL OR c.search_text LIKE $1)
      AND ($2::text IS NULL OR c.city = $2)`;
    const { skip, take } = skipTake(query);

    const [rows, counts] = await Promise.all([
      this.dataSource.query<CommunityListRow[]>(
        `SELECT c.id, c.slug, c.name, c.short_description, c.city, c.category,
                  c.brand_color, count(m.id)::int AS member_count
           FROM communities c
           LEFT JOIN memberships m ON m.community_id = c.id AND m.status = 'APPROVED'
           WHERE ${matches} AND ($3::text IS NULL OR c.category = $3)
           GROUP BY c.id
           ORDER BY member_count DESC, c.name COLLATE "${TURKISH_COLLATION}", c.id
           LIMIT $4 OFFSET $5`,
        [...filters, query.category ?? null, take, skip],
      ),
      this.dataSource.query<CategoryCountRow[]>(
        `SELECT c.category, count(*)::int AS total
           FROM communities c
           WHERE ${matches}
           GROUP BY c.category`,
        filters,
      ),
    ]);

    const countOf = new Map(counts.map((row) => [row.category, row.total]));
    return {
      items: rows.map((row) => ({
        id: row.id,
        slug: row.slug,
        name: row.name,
        shortDescription: row.short_description,
        city: row.city,
        category: row.category,
        brandColor: row.brand_color,
        memberCount: row.member_count,
      })),
      total: query.category
        ? (countOf.get(query.category) ?? 0)
        : counts.reduce((sum, row) => sum + row.total, 0),
      categoryCounts: Object.fromEntries(
        CATEGORY_KEYS.map((key) => [key, countOf.get(key) ?? 0]),
      ) as CategoryCounts,
    };
  }

  /** Herkese açık sayfa: pasif topluluk, var olmayan toplulukla aynı 404'ü verir. */
  async findActiveBySlug(slug: string): Promise<Community> {
    const community = isSlug(slug)
      ? await this.communities.findOneBy({ slug, isActive: true })
      : null;
    if (!community) throw notFound();
    return community;
  }

  /** Onaylı üye sayısı (yöneticiler dahil). */
  countMembers(communityId: string): Promise<number> {
    return this.memberships.countBy({
      communityId,
      status: MembershipStatus.Approved,
    });
  }

  /**
   * Yönetim paneli özeti. Her bölüm yalnızca ilgili izin varsa hesaplanır;
   * izni olmayan yöneticiye o bölümün sayısı da dönmez (plan 3.4).
   */
  async getOverview(
    communityId: string,
    permissions: CommunityPermission[],
  ): Promise<CommunityOverviewResponse> {
    const [memberCount, applications, upcomingEvents] = await Promise.all([
      this.countMembers(communityId),
      permissions.includes(CommunityPermission.Members)
        ? this.summarizePendingApplications(communityId)
        : null,
      permissions.includes(CommunityPermission.Events)
        ? this.findUpcomingEvents(communityId)
        : null,
    ]);
    return { memberCount, applications, upcomingEvents };
  }

  /**
   * Sayfa bilgilerini ve başvuru sorularını günceller; yalnızca gönderilen alanlar değişir
   * (plan 7.4). Arama metni ad, şehir ve kategoriden yeniden üretilir.
   *
   * Satır kilitlenip yeniden okunur: aynı anda biri şehri, diğeri kategoriyi değiştiren iki
   * yönetici birbirinin değişikliğini arama metninde ezmez.
   */
  async update(
    communityId: string,
    dto: UpdateCommunityDto,
  ): Promise<Community> {
    return this.dataSource.transaction(async (tx) => {
      const community = await tx.findOneOrFail(Community, {
        where: { id: communityId },
        lock: { mode: 'for_no_key_update' },
      });

      const { applicationQuestions, ...pageInfo } = dto;
      // DTO sınıfı gönderilmeyen alanları da `undefined` olarak taşır; onlar atlanır.
      const sent = Object.fromEntries(
        Object.entries(pageInfo).filter(([, value]) => value !== undefined),
      );
      Object.assign(community, sent);
      if (applicationQuestions !== undefined) {
        community.applicationQuestions = mergeQuestions(
          community.applicationQuestions,
          applicationQuestions,
        );
      }
      community.searchText = buildCommunitySearchText(community);

      return tx.save(community);
    });
  }

  private async summarizePendingApplications(communityId: string) {
    const where = { communityId, status: MembershipStatus.Pending };
    const [pendingCount, oldest] = await Promise.all([
      this.memberships.countBy(where),
      this.memberships.findOne({
        select: { id: true, createdAt: true },
        where,
        order: { createdAt: 'ASC' },
      }),
    ]);
    return {
      pendingCount,
      oldestPendingAppliedAt: oldest ? oldest.createdAt.toISOString() : null,
    };
  }

  /** Henüz bitmemiş, iptal edilmemiş etkinlikler (taslaklar dahil), en yakın önce. */
  private async findUpcomingEvents(communityId: string) {
    const events = await this.events.find({
      select: { slug: true, title: true, startsAt: true, status: true },
      where: {
        communityId,
        status: In([EventStatus.Draft, EventStatus.Published]),
        endsAt: MoreThanOrEqual(new Date()),
      },
      order: { startsAt: 'ASC', id: 'ASC' },
      take: OVERVIEW_EVENT_LIMIT,
    });
    return events.map((event) => ({
      slug: event.slug,
      title: event.title,
      startsAt: event.startsAt.toISOString(),
      status: event.status,
    }));
  }
}

/**
 * Gönderilen liste, var olan soruların tamamının yerine geçer (plan 7.4, karar #1).
 * Kimliği var olan bir soruyla eşleşen öğe o sorunun düzenlenmiş hâlidir ve kimliğini
 * korur; diğerleri yeni sorudur ve kimliğini sunucu verir. Önceki başvuruların
 * cevapları kendi soru metnini taşıdığı için bundan etkilenmez.
 */
function mergeQuestions(
  existing: ApplicationQuestion[],
  questions: ApplicationQuestionDto[],
): ApplicationQuestion[] {
  const existingIds = new Set(existing.map((question) => question.id));
  const usedIds = new Set<string>();
  return questions.map((question) => {
    const id =
      question.id !== undefined && existingIds.has(question.id)
        ? question.id
        : randomUUID();
    if (usedIds.has(id)) {
      throw new AppException(
        ErrorCode.ValidationError,
        'Gönderilen bilgiler geçersiz.',
        HttpStatus.BAD_REQUEST,
        [
          {
            field: 'applicationQuestions',
            message: 'Aynı soru listede birden çok kez yer alıyor.',
          },
        ],
      );
    }
    usedIds.add(id);
    return { id, text: question.text };
  });
}
