import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { AppException, notFound } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { isUniqueViolation } from '../../common/utils/db-errors.js';
import {
  type PageQuery,
  type Paginated,
  paginate,
  skipTake,
} from '../../common/utils/paginate.js';
import type { ApplicationQuestion } from '../communities/application-question.js';
import type { BrandColor } from '../communities/brand-colors.js';
import { Community } from '../communities/entities/community.entity.js';
import type { User } from '../users/entities/user.entity.js';
import type { ApplicationAnswer } from './application-answer.js';
import { CommunityPermission } from './community-permission.js';
import type { ApplicationStatus } from './dto/application-list-query.dto.js';
import type { ApplicationAnswerDto } from './dto/apply.dto.js';
import type { MyMembershipResponse } from './dto/membership-responses.dto.js';
import { AdminPermission } from './entities/admin-permission.entity.js';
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

interface MyMembershipRow {
  status: MembershipStatus;
  role: MembershipRole;
  created_at: Date;
  name: string;
  slug: string;
  brand_color: BrandColor;
}

@Injectable()
export class MembershipsService {
  constructor(
    @InjectRepository(Membership)
    private readonly memberships: Repository<Membership>,
    @InjectRepository(Community)
    private readonly communities: Repository<Community>,
    private readonly dataSource: DataSource,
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
   * başvuran `PENDING`, ayrılan ya da başvurusunu geri çeken `NONE` görür.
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
        'Başvurmak için önce e-posta adresinizi doğrulayın.',
        HttpStatus.FORBIDDEN,
      );
    }
    const community = await this.communities.findOneBy({
      slug: communitySlug,
      isActive: true,
    });
    if (!community) throw notFound();

    const applicationAnswers = matchAnswers(
      community.applicationQuestions,
      answers,
    );
    await this.assertNoActiveMembership(user.id, community.id);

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

  /** Bekleyen başvuruyu geri çeker. Bekleyen başvuru yoksa 404. */
  async withdrawApplication(userId: string, communitySlug: string) {
    const community = await this.communities.findOneBy({ slug: communitySlug });
    if (!community) throw notFound();

    // Koşullu güncelleme: bu arada karar verildiyse satır artık PENDING değildir.
    const result = await this.memberships.update(
      {
        communityId: community.id,
        userId,
        status: MembershipStatus.Pending,
      },
      { status: MembershipStatus.Left },
    );
    if (!result.affected) throw notFound();
  }

  /**
   * Topluluktan ayrılır (`LEFT`). Yönetici ayrılırken rolü ve izinleri de düşer.
   * Topluluğun son yöneticisi ve ADMINS iznine sahip son yöneticisi ayrılamaz
   * (plan 3.4, 7.5). Yönetici kadrosunu değiştiren işlemler topluluk satırını
   * kilitler; aynı anda ayrılmak isteyen son iki yöneticiden yalnızca biri ayrılabilir.
   */
  async leave(userId: string, communitySlug: string): Promise<void> {
    await this.dataSource.transaction(async (tx) => {
      const community = await tx.findOne(Community, {
        where: { slug: communitySlug },
        lock: { mode: 'pessimistic_write' },
      });
      if (!community) throw notFound();

      const own = await tx.findOneBy(Membership, {
        communityId: community.id,
        userId,
        status: MembershipStatus.Approved,
      });
      if (!own) throw notFound();

      if (own.role === MembershipRole.Admin) {
        const otherAdmins = (
          await tx.find(Membership, {
            select: { id: true },
            where: {
              communityId: community.id,
              status: MembershipStatus.Approved,
              role: MembershipRole.Admin,
            },
          })
        ).filter((admin) => admin.id !== own.id);
        if (otherAdmins.length === 0) {
          throw new AppException(
            ErrorCode.LastAdminCannotLeave,
            'Topluluğun tek yöneticisi olduğunuz için ayrılamazsınız. Önce başka bir üyeyi yönetici yapın.',
            HttpStatus.CONFLICT,
          );
        }

        const ownsAdminsPermission = await tx.existsBy(AdminPermission, {
          membershipId: own.id,
          permission: CommunityPermission.Admins,
        });
        if (ownsAdminsPermission) {
          const anotherManager = await tx.existsBy(AdminPermission, {
            membershipId: In(otherAdmins.map((admin) => admin.id)),
            permission: CommunityPermission.Admins,
          });
          if (!anotherManager) {
            throw new AppException(
              ErrorCode.LastAdminManager,
              'Yönetici atayabilen tek kişi sizsiniz. Ayrılmadan önce bu izni başka bir yöneticiye verin.',
              HttpStatus.CONFLICT,
            );
          }
        }
        await tx.delete(AdminPermission, { membershipId: own.id });
      }

      // Rol de düşer: ayrılan satır ADMIN kalamaz (CHK_memberships_admin_is_approved).
      await tx.update(
        Membership,
        { id: own.id },
        { status: MembershipStatus.Left, role: MembershipRole.Member },
      );
    });
  }

  /**
   * "Hesabım" için: kullanıcının topluluklardaki durumu, en yeni başvuru önce.
   * Topluluk başına en son satır alınır; ayrıldığı ya da başvurusunu geri çektiği
   * topluluklar listede yer almaz.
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
      `SELECT m.status, m.role, m.created_at, c.name, c.slug, c.brand_color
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

  /** Onaylı üyeler (yöneticiler dahil), ada göre. */
  async findMembers(
    communityId: string,
    query: PageQuery,
  ): Promise<Paginated<Membership>> {
    const [items, total] = await this.memberships.findAndCount({
      where: { communityId, status: MembershipStatus.Approved },
      relations: { user: true },
      order: { user: { fullName: 'ASC' }, id: 'ASC' },
      ...skipTake(query),
    });
    return paginate(items, total, query);
  }

  /** Başvurular. Bekleyenlerde en eski önce (sırası gelen), diğerlerinde en yeni önce. */
  async findApplications(
    communityId: string,
    status: ApplicationStatus,
    query: PageQuery,
  ): Promise<Paginated<Membership>> {
    const direction = status === MembershipStatus.Pending ? 'ASC' : 'DESC';
    const [items, total] = await this.memberships.findAndCount({
      where: { communityId, status },
      relations: { user: true },
      order: { createdAt: direction, id: direction },
      ...skipTake(query),
    });
    return paginate(items, total, query);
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
        'Bu topluluğun zaten üyesisiniz.',
        HttpStatus.CONFLICT,
      );
    }
    throw alreadyPending();
  }
}

function alreadyPending(): AppException {
  return new AppException(
    ErrorCode.MembershipAlreadyPending,
    'Bu topluluğa zaten bekleyen bir başvurunuz var.',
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
        : 'Topluluğun bütün sorularını cevaplayın.',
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
