import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { DataSource, type EntityManager, In, Repository } from 'typeorm';
import { AppException, notFound } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { isUniqueViolation } from '../../common/utils/db-errors.js';
import { containsPattern } from '../../common/utils/like-pattern.js';
import { normalizeSearch } from '../../common/utils/normalize-search.js';
import { normalizeSearchSql } from '../../common/utils/normalize-search-sql.js';
import { isSlug } from '../../common/utils/slugify.js';
import {
  type PageQuery,
  type Paginated,
  paginate,
  skipTake,
} from '../../common/utils/paginate.js';
import { TURKISH_COLLATION } from '../../common/utils/turkish-collation.js';
import type { ApplicationQuestion } from '../communities/application-question.js';
import type { BrandColor } from '../communities/brand-colors.js';
import { Community } from '../communities/entities/community.entity.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { User } from '../users/entities/user.entity.js';
import {
  assertNotLastManager,
  demoteToMember,
  lockAdminRoster,
} from './admin-roster.js';
import type { ApplicationAnswer } from './application-answer.js';
import type { ApplicationStatus } from './dto/application-list-query.dto.js';
import type { ApplicationAnswerDto } from './dto/apply.dto.js';
import type { MemberListQueryDto } from './dto/member-list-query.dto.js';
import type {
  MemberCounts,
  MyMembershipResponse,
} from './dto/membership-responses.dto.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from './entities/membership.entity.js';

/** Plan 14.1: kullanıcının bir topluluktaki durumu. */
export interface ViewerMembershipState {
  membershipStatus: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
  /** Yalnızca onaylı üyelikte dolu. */
  role: MembershipRole | null;
  /** Son başvurunun tarihi; `NONE` durumunda boş. */
  appliedAt: Date | null;
}

const NO_MEMBERSHIP: ViewerMembershipState = {
  membershipStatus: 'NONE',
  role: null,
  appliedAt: null,
};

/** Aktif satır: bekleyen başvuru ya da onaylı üyelik. Kullanıcı başına en fazla bir tane olur. */
const ACTIVE_STATUSES = [MembershipStatus.Pending, MembershipStatus.Approved];

/**
 * Yönetim listelerinde başka bir kullanıcıdan okunan alanlar. E-posta ve telefon
 * veritabanından hiç çekilmez (karar #6); yanıta yanlışlıkla da giremez.
 */
const LISTED_USER_FIELDS = ['id', 'fullName'] as const;

/**
 * Katılma tarihi: başvurunun kabul edildiği an. Platformun atadığı yöneticide karar
 * tarihi yoktur; üyeliğin açıldığı an sayılır (`toMemberResponse` ile aynı kural).
 */
const JOINED_AT = 'COALESCE(membership.decidedAt, membership.createdAt)';

/** "Bu ay katılan" sayısındaki ayın başı bu saate göre belirlenir. */
const LOCAL_TIME_ZONE = 'Europe/Istanbul';

/** Başvuru yanıtı için okunan alanlar; kullanıcıdan yalnızca adı (karar #6). */
const APPLICATION_FIELDS = {
  id: true,
  userId: true,
  status: true,
  createdAt: true,
  decidedAt: true,
  applicationAnswers: true,
  user: { id: true, fullName: true },
} as const;

interface MyMembershipRow {
  status: MembershipStatus;
  role: MembershipRole;
  created_at: Date;
  name: string;
  slug: string;
  brand_color: BrandColor;
  is_active: boolean;
}

/** Başvuru ve üyelik (plan 7.5). Yönetici işlemleri `CommunityAdminsService`'tedir. */
@Injectable()
export class MembershipsService {
  constructor(
    @InjectRepository(Membership)
    private readonly memberships: Repository<Membership>,
    @InjectRepository(Community)
    private readonly communities: Repository<Community>,
    private readonly dataSource: DataSource,
    private readonly notifications: NotificationsService,
  ) {}

  // ---------------------------------------------------------------------------
  // Başka modüllerin kullandığı sözleşme (plan 8.2). İmzalar sabittir.
  // ---------------------------------------------------------------------------

  /** Kullanıcı bu topluluğun onaylı üyesi mi (yöneticiler de üyedir). */
  isApprovedMember(userId: string, communityId: string): Promise<boolean> {
    return this.memberships.existsBy({
      userId,
      communityId,
      status: MembershipStatus.Approved,
    });
  }

  /** Tek topluluk için `viewer` durumu. Oturum yoksa (`userId` boş) `NONE` döner. */
  async getViewerState(
    userId: string | null,
    communityId: string,
  ): Promise<ViewerMembershipState> {
    const states = await this.getViewerStates(userId, [communityId]);
    return states.get(communityId) ?? NO_MEMBERSHIP;
  }

  /**
   * Liste yanıtları için: sayfadaki bütün toplulukların durumunu tek sorguyla getirir.
   * Verilen her topluluk kimliği sonuçta yer alır; satırı olmayanlar `NONE` olur.
   * Durum, kullanıcının o topluluktaki en son satırından okunur: reddedilip yeniden
   * başvuran `PENDING`, ayrılan `NONE` görür. Geri çekilen başvurunun satırı silindiği
   * için ondan önceki satır geçerli olur: ilk kez başvurup geri çeken `NONE`, daha önce
   * reddedilmiş olan yine `REJECTED` görür ("daha önce reddedildin, yeniden başvurabilirsin").
   */
  async getViewerStates(
    userId: string | null,
    communityIds: string[],
  ): Promise<Map<string, ViewerMembershipState>> {
    const states = new Map<string, ViewerMembershipState>(
      communityIds.map((id) => [id, NO_MEMBERSHIP]),
    );
    if (!userId || communityIds.length === 0) return states;

    const latest = await this.memberships
      .createQueryBuilder('membership')
      .distinctOn(['membership.communityId'])
      .where('membership.userId = :userId', { userId })
      .andWhere('membership.communityId IN (:...communityIds)', {
        communityIds,
      })
      .orderBy('membership.communityId')
      .addOrderBy('membership.createdAt', 'DESC')
      .addOrderBy('membership.id', 'DESC')
      .getMany();

    for (const membership of latest) {
      states.set(membership.communityId, toViewerState(membership));
    }
    return states;
  }

  // ---------------------------------------------------------------------------
  // Kullanıcının kendi başvurusu ve üyeliği (plan 7.5)
  // ---------------------------------------------------------------------------

  /**
   * Başvuru açar (`PENDING`). Başvuran, oturumdaki kullanıcıdır (plan 3.3).
   * E-postası doğrulanmamış kullanıcı başvuramaz (karar #11). Pasif ya da var olmayan
   * topluluk aynı 404'ü verir.
   */
  async apply(
    user: User,
    communitySlug: string,
    answers: ApplicationAnswerDto[],
  ): Promise<ViewerMembershipState> {
    if (!user.emailVerifiedAt) {
      throw new AppException(
        ErrorCode.EmailNotVerified,
        'Başvurmak için önce e-posta adresini doğrula.',
        HttpStatus.FORBIDDEN,
      );
    }
    const community = isSlug(communitySlug)
      ? await this.communities.findOneBy({
          slug: communitySlug,
          isActive: true,
        })
      : null;
    if (!community) throw notFound();

    // Önce "zaten başvurusu var mı" sorulur: bekleyen başvurusu olan kişi, cevapları
    // eksik gönderse de 400 yerine asıl nedeni (409) görür.
    await this.assertNoActiveMembership(user.id, community.id);
    const applicationAnswers = matchAnswers(
      community.applicationQuestions,
      answers,
    );

    try {
      const membership = await this.memberships.save({
        communityId: community.id,
        userId: user.id,
        status: MembershipStatus.Pending,
        role: MembershipRole.Member,
        applicationAnswers,
      });
      return toViewerState(membership);
    } catch (error) {
      // Aynı anda gelen ikinci başvuruyu veritabanı reddeder (plan 5.9).
      if (isUniqueViolation(error, 'UQ_memberships_active_per_user')) {
        await this.assertNoActiveMembership(user.id, community.id);
        throw alreadyPending();
      }
      throw error;
    }
  }

  /**
   * Bekleyen başvuruyu geri çeker; bekleyen başvuru yoksa 404.
   * Satır silinir: geri çekilen başvurunun cevapları (kişisel veri) saklanmaz ve
   * "başvur, geri çek" döngüsü tabloyu büyütmez. Koşul `PENDING` olduğu için bu arada
   * karar verilmiş bir başvuru ya da onaylı üyelik bu yolla silinemez.
   */
  async withdrawApplication(
    userId: string,
    communitySlug: string,
  ): Promise<void> {
    const community = isSlug(communitySlug)
      ? await this.communities.findOneBy({ slug: communitySlug })
      : null;
    if (!community) throw notFound();

    const result = await this.memberships.delete({
      communityId: community.id,
      userId,
      status: MembershipStatus.Pending,
    });
    if (!result.affected) throw notFound();
  }

  /**
   * Topluluktan ayrılır (`LEFT`). Yönetici ayrılırken rolü ve izinleri de düşer.
   * Topluluğun tek yöneticisi ayrılamaz (`LAST_ADMIN_CANNOT_LEAVE`); başka yönetici var
   * ama ADMINS izni yalnızca ayrılmak isteyendeyse o da ayrılamaz (`LAST_ADMIN_MANAGER`).
   * İkisi birden geçerliyse ilki döner (plan 3.4, 7.5).
   *
   * Yönetici ayrılırken kadro kilitlenir (`lockAdminRoster`); aynı anda ayrılmak isteyen
   * son iki yöneticiden yalnızca biri ayrılabilir. Sıradan üye kilit almaz. Yöneticinin
   * ayrılması, kalan yöneticilere bildirim yazar (plan 3.4).
   */
  async leave(userId: string, communitySlug: string): Promise<void> {
    const community = isSlug(communitySlug)
      ? await this.communities.findOneBy({ slug: communitySlug })
      : null;
    if (!community) throw notFound();

    if (await this.leaveAsMember(userId, community.id)) return;
    // Üye olmayan kişi için kilit alınmaz; doğrudan 404.
    const isMember = await this.isApprovedMember(userId, community.id);
    if (!isMember) throw notFound();
    await this.dataSource.transaction((tx) =>
      this.leaveAsAdmin(tx, userId, community.id),
    );
  }

  /**
   * Sıradan üyeyi tek, koşullu bir güncellemeyle çıkarır. Koşula `role = MEMBER` dahildir:
   * kişi yöneticiyse (ya da bu arada yönetici yapıldıysa) satır değişmez ve `false` döner.
   */
  private async leaveAsMember(
    userId: string,
    communityId: string,
  ): Promise<boolean> {
    const result = await this.memberships.update(
      {
        communityId,
        userId,
        status: MembershipStatus.Approved,
        role: MembershipRole.Member,
      },
      { status: MembershipStatus.Left },
    );
    return Boolean(result.affected);
  }

  private async leaveAsAdmin(
    tx: EntityManager,
    userId: string,
    communityId: string,
  ): Promise<void> {
    const roster = await lockAdminRoster(tx, communityId);
    const own = roster.find((admin) => admin.userId === userId);

    if (own) {
      if (roster.length === 1) {
        throw new AppException(
          ErrorCode.LastAdminCannotLeave,
          'Topluluğun tek yöneticisi olduğun için ayrılamazsın. Önce başka bir üyeyi yönetici yap.',
          HttpStatus.CONFLICT,
        );
      }
      assertNotLastManager(
        roster,
        own,
        'Yönetici atayabilen tek kişi sensin. Ayrılmadan önce bu izni başka bir yöneticiye ver.',
      );
      // Rol de düşer: ayrılan satır ADMIN kalamaz (CHK_memberships_admin_is_approved).
      await demoteToMember(tx, own.membershipId);
    }

    // Kilit beklenirken yöneticiliği bitmiş ya da üyelikten çıkmış olabilir.
    const left = await tx.update(
      Membership,
      { communityId, userId, status: MembershipStatus.Approved },
      { status: MembershipStatus.Left },
    );
    if (!left.affected) throw notFound();
    if (own) {
      await this.notifications.notifyAdminPermissionsChanged(tx, {
        communityId,
        userId,
      });
    }
  }

  /**
   * "Hesabım" için: kullanıcının topluluklardaki durumu, en yeni başvuru önce.
   * Topluluk başına en son satır alınır; ayrıldığı topluluklar listede yer almaz.
   * Pasif topluluk da listelenir (kişi hâlâ üyesidir); sayfası 404 döndüğü için
   * `isActive` ile ayırt edilir.
   */
  async findMine(
    userId: string,
    query: PageQuery,
  ): Promise<Paginated<MyMembershipResponse>> {
    const latestPerCommunity = `
      SELECT DISTINCT ON (community_id) community_id, status, role, created_at, id
      FROM memberships
      WHERE user_id = $1
      ORDER BY community_id, created_at DESC, id DESC`;
    const { skip, take } = skipTake(query);

    const rows: MyMembershipRow[] = await this.dataSource.query(
      `SELECT m.status, m.role, m.created_at, c.name, c.slug, c.brand_color, c.is_active
       FROM (${latestPerCommunity}) m
       JOIN communities c ON c.id = m.community_id
       WHERE m.status <> 'LEFT'
       ORDER BY m.created_at DESC, m.id DESC
       LIMIT $2 OFFSET $3`,
      [userId, take, skip],
    );
    const [{ total }]: [{ total: number }] = await this.dataSource.query(
      `SELECT count(*)::int AS total FROM (${latestPerCommunity}) m
       WHERE m.status <> 'LEFT'`,
      [userId],
    );

    return paginate(
      rows.map((row) => ({
        community: {
          name: row.name,
          slug: row.slug,
          brandColor: row.brand_color,
          isActive: row.is_active,
        },
        status: row.status,
        role: row.status === MembershipStatus.Approved ? row.role : null,
        appliedAt: row.created_at.toISOString(),
      })),
      total,
      query,
    );
  }

  // ---------------------------------------------------------------------------
  // Yönetim (plan 7.5). Çağıran uçlar MEMBERS izni ister; her sorgu topluluk
  // kimliğiyle sınırlanır (plan 3.3).
  // ---------------------------------------------------------------------------

  /**
   * Onaylı üyeler (yöneticiler dahil); adda arama ve rol süzgeciyle. Varsayılan sıralama
   * ada ve Türkçe alfabeye göredir
   * (ç, ğ, ı, i, ö, ş, ü doğru yerde); veritabanının varsayılan sıralaması bunu sağlamaz.
   * Her üyeliğin tek kullanıcısı olduğu için birleştirme satır çoğaltmaz; limit/offset güvenlidir.
   */
  async findMembers(
    communityId: string,
    query: MemberListQueryDto,
  ): Promise<Paginated<Membership>> {
    const { skip, take } = skipTake(query);
    const list = this.memberships
      .createQueryBuilder('membership')
      .innerJoin('membership.user', 'member')
      .select([
        'membership.id',
        'membership.role',
        'membership.createdAt',
        'membership.decidedAt',
        ...LISTED_USER_FIELDS.map((field) => `member.${field}`),
      ])
      .where('membership.communityId = :communityId', { communityId })
      .andWhere('membership.status = :status', {
        status: MembershipStatus.Approved,
      });

    const needle = normalizeSearch(query.q ?? '');
    if (needle) {
      list.andWhere(`${normalizeSearchSql('member.fullName')} LIKE :pattern`, {
        pattern: containsPattern(needle),
      });
    }
    if (query.role) {
      list.andWhere('membership.role = :role', { role: query.role });
    }
    if (query.sort === 'newest') {
      list.orderBy(JOINED_AT, 'DESC');
    } else {
      list.orderBy(`member.fullName COLLATE "${TURKISH_COLLATION}"`, 'ASC');
    }

    const [items, total] = await list
      .addOrderBy('membership.id', 'ASC')
      .offset(skip)
      .limit(take)
      .getManyAndCount();
    return paginate(items, total, query);
  }

  /** Üye listesinin yanındaki sayılar; arama ve süzgeçten etkilenmez. */
  async countMembersByKind(communityId: string): Promise<MemberCounts> {
    const [counts] = await this.dataSource.query<MemberCounts[]>(
      `SELECT count(*)::int AS "members",
              count(*) FILTER (WHERE role = 'ADMIN')::int AS "admins",
              count(*) FILTER (
                WHERE COALESCE(decided_at, created_at) >=
                      date_trunc('month', now() AT TIME ZONE $2) AT TIME ZONE $2
              )::int AS "joinedThisMonth"
       FROM memberships
       WHERE community_id = $1 AND status = 'APPROVED'`,
      [communityId, LOCAL_TIME_ZONE],
    );
    return counts;
  }

  /** Başvurular. Bekleyenlerde en eski önce (sırası gelen), diğerlerinde en yeni önce. */
  async findApplications(
    communityId: string,
    status: ApplicationStatus,
    query: PageQuery,
  ): Promise<Paginated<Membership>> {
    const direction = status === MembershipStatus.Pending ? 'ASC' : 'DESC';
    const [items, total] = await this.memberships.findAndCount({
      select: APPLICATION_FIELDS,
      where: { communityId, status },
      relations: { user: true },
      order: { createdAt: direction, id: direction },
      ...skipTake(query),
    });
    return paginate(items, total, query);
  }

  /**
   * Bekleyen başvuruyu kabul ya da reddeder (US-05). Karar koşullu güncellemeyle yazılır:
   * aynı başvuruya iki yönetici aynı anda karar verirse yalnızca ilki işler, diğeri
   * `APPLICATION_ALREADY_DECIDED` alır (plan 5.9). Başvurana bildirim aynı transaction'da
   * yazılır; e-postayı bildirim işi sonra gönderir.
   */
  async decide(
    communityId: string,
    applicationId: string,
    decidedById: string,
    approved: boolean,
  ): Promise<Membership> {
    if (!isUUID(applicationId)) throw notFound();
    return this.dataSource.transaction(async (tx) => {
      const result = await tx.update(
        Membership,
        { id: applicationId, communityId, status: MembershipStatus.Pending },
        {
          status: approved
            ? MembershipStatus.Approved
            : MembershipStatus.Rejected,
          decidedAt: () => 'now()',
          decidedById,
        },
      );
      if (!result.affected) {
        const exists = await tx.existsBy(Membership, {
          id: applicationId,
          communityId,
        });
        if (!exists) throw notFound();
        throw new AppException(
          ErrorCode.ApplicationAlreadyDecided,
          'Bu başvuruya zaten karar verilmiş.',
          HttpStatus.CONFLICT,
        );
      }

      const application = await tx.findOneOrFail(Membership, {
        select: APPLICATION_FIELDS,
        where: { id: applicationId, communityId },
        relations: { user: true },
      });
      await this.notifications.notifyMembershipDecision(tx, {
        userId: application.userId,
        communityId,
        approved,
      });
      return application;
    });
  }

  private async assertNoActiveMembership(
    userId: string,
    communityId: string,
  ): Promise<void> {
    const active = await this.memberships.findOne({
      select: { id: true, status: true },
      where: { userId, communityId, status: In(ACTIVE_STATUSES) },
    });
    if (!active) return;
    if (active.status === MembershipStatus.Approved) {
      throw new AppException(
        ErrorCode.MembershipAlreadyMember,
        'Bu topluluğun zaten üyesisin.',
        HttpStatus.CONFLICT,
      );
    }
    throw alreadyPending();
  }
}

function alreadyPending(): AppException {
  return new AppException(
    ErrorCode.MembershipAlreadyPending,
    'Bu topluluğa zaten bekleyen bir başvurun var.',
    HttpStatus.CONFLICT,
  );
}

function toViewerState(membership: Membership): ViewerMembershipState {
  switch (membership.status) {
    case MembershipStatus.Pending:
      return {
        membershipStatus: 'PENDING',
        role: null,
        appliedAt: membership.createdAt,
      };
    case MembershipStatus.Approved:
      return {
        membershipStatus: 'APPROVED',
        role: membership.role,
        appliedAt: membership.createdAt,
      };
    case MembershipStatus.Rejected:
      return {
        membershipStatus: 'REJECTED',
        role: null,
        appliedAt: membership.createdAt,
      };
    default:
      return NO_MEMBERSHIP;
  }
}

/**
 * Cevapları topluluğun o anki sorularıyla eşleştirir (plan 7.5, karar #1): her soruya
 * tam bir cevap olmalı, başka soruya cevap olmamalı. Sonuç soruların sırasındadır ve
 * her cevap sorunun o anki metnini taşır.
 */
export function matchAnswers(
  questions: ApplicationQuestion[],
  answers: ApplicationAnswerDto[],
): ApplicationAnswer[] {
  const invalid = (message: string) =>
    new AppException(
      ErrorCode.ValidationError,
      'Gönderilen bilgiler geçersiz.',
      HttpStatus.BAD_REQUEST,
      [{ field: 'answers', message }],
    );

  if (answers.length !== questions.length) {
    throw invalid(
      questions.length === 0
        ? 'Bu topluluk başvuruda soru sormuyor.'
        : 'Topluluğun bütün sorularını cevapla.',
    );
  }
  const byQuestion = new Map(answers.map((item) => [item.questionId, item]));
  if (byQuestion.size !== answers.length) {
    throw invalid('Aynı soruya birden çok cevap gönderildi.');
  }

  return questions.map((question) => {
    const answer = byQuestion.get(question.id);
    if (!answer) throw invalid('Cevaplar topluluğun sorularıyla eşleşmiyor.');
    return {
      questionId: question.id,
      question: question.text,
      answer: answer.answer,
    };
  });
}
