import { randomInt } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { DataSource, type EntityManager, In, IsNull } from 'typeorm';
import { AppException, notFound } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { isUniqueViolation } from '../../common/utils/db-errors.js';
import { containsPattern } from '../../common/utils/like-pattern.js';
import { normalizeSearch } from '../../common/utils/normalize-search.js';
import { paginate, skipTake } from '../../common/utils/paginate.js';
import { TURKISH_COLLATION } from '../../common/utils/turkish-collation.js';
import { BRAND_COLORS } from '../communities/brand-colors.js';
import { Community } from '../communities/entities/community.entity.js';
import { buildCommunitySearchText } from '../communities/search-text.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from '../memberships/entities/membership.entity.js';
import { grantAllPermissions } from '../memberships/grant-all-permissions.js';
import { User } from '../users/entities/user.entity.js';
import type { CreatePlatformCommunityDto } from './dto/create-platform-community.dto.js';
import type { PlatformCommunityListQueryDto } from './dto/platform-community-list-query.dto.js';
import type {
  PlatformCommunityAdminResponse,
  PlatformCommunityListResponse,
  PlatformCommunityResponse,
} from './dto/platform-community-responses.dto.js';
import type { UpdatePlatformCommunityDto } from './dto/update-platform-community.dto.js';

/**
 * Platform yöneticisinin topluluk işlemleri (plan 7.10, US-03).
 *
 * Yönetici ekleme ve çıkarma burada henüz yoktur: ikisi de bildirim yazmak zorundadır
 * (plan 3.4) ve bildirim servisiyle birlikte eklenir.
 */
@Injectable()
export class PlatformCommunitiesService {
  constructor(private readonly dataSource: DataSource) {}

  /** Bütün topluluklar, pasifler dahil; ada göre, Türkçe alfabe sırasıyla. */
  async findPage(
    query: PlatformCommunityListQueryDto,
  ): Promise<PlatformCommunityListResponse> {
    const needle = normalizeSearch(query.q ?? '');
    const pattern = needle ? containsPattern(needle) : null;
    const { skip, take } = skipTake(query);

    const matching = () => {
      const builder = this.dataSource
        .getRepository(Community)
        .createQueryBuilder('community');
      return pattern
        ? builder.where(
            '(community.searchText LIKE :pattern OR community.slug LIKE :pattern)',
            { pattern },
          )
        : builder;
    };
    const page = matching()
      .orderBy(`community.name COLLATE "${TURKISH_COLLATION}"`, 'ASC')
      .addOrderBy('community.id', 'ASC')
      .offset(skip)
      .limit(take);
    if (query.isActive !== undefined) {
      page.andWhere('community.isActive = :isActive', {
        isActive: query.isActive,
      });
    }

    const [communities, counts] = await Promise.all([
      page.getMany(),
      matching()
        .select('count(*) FILTER (WHERE community.isActive)::int', 'active')
        .addSelect(
          'count(*) FILTER (WHERE NOT community.isActive)::int',
          'passive',
        )
        .getRawOne<{ active: number; passive: number }>(),
    ]);
    const statusCounts = counts ?? { active: 0, passive: 0 };
    const total =
      query.isActive === undefined
        ? statusCounts.active + statusCounts.passive
        : query.isActive
          ? statusCounts.active
          : statusCounts.passive;

    const { items, meta } = paginate(
      await this.withAdmins(this.dataSource.manager, communities),
      total,
      query,
    );
    return { items, meta: { ...meta, statusCounts } };
  }

  async findOne(communityId: string): Promise<PlatformCommunityResponse> {
    const community = isUUID(communityId)
      ? await this.dataSource.manager.findOneBy(Community, { id: communityId })
      : null;
    if (!community) throw notFound();
    return this.toResponse(this.dataSource.manager, community);
  }

  /**
   * Topluluğu ilk yöneticisiyle birlikte açar. Üçü tek transaction içindedir: topluluk,
   * yöneticinin onaylı üyeliği ve bütün izinleri. Biri yazılamazsa hiçbiri kalmaz;
   * yöneticisiz topluluk oluşamaz.
   *
   * @param openedById Topluluğu açan platform yöneticisi; üyelik kararını veren olarak
   *   kaydedilir. İzinlerin `granted_by` alanı ise boştur: "platform verdi" demektir.
   */
  async create(
    dto: CreatePlatformCommunityDto,
    openedById: string,
  ): Promise<PlatformCommunityResponse> {
    const { adminEmail, ...page } = dto;
    return this.rejectTakenSlug(() =>
      this.dataSource.transaction(async (tx) => {
        const admin = await findFutureAdmin(tx, adminEmail);
        const community = await tx.save(Community, {
          ...page,
          description: page.description || page.shortDescription,
          brandColor:
            page.brandColor ?? BRAND_COLORS[randomInt(BRAND_COLORS.length)],
          isActive: true,
          searchText: buildCommunitySearchText(page),
        });
        const membership = await tx.save(Membership, {
          communityId: community.id,
          userId: admin.id,
          status: MembershipStatus.Approved,
          role: MembershipRole.Admin,
          decidedAt: new Date(),
          decidedById: openedById,
        });
        await grantAllPermissions(tx, membership.id);
        return this.toResponse(tx, community);
      }),
    );
  }

  /**
   * Adı, adresi ve aktifliği değiştirir. Satır kilitlenip yeniden okunur: aynı anda
   * topluluğun yöneticisi şehri ya da kategoriyi değiştiriyorsa arama metni iki
   * değişikliği de içerir (`CommunitiesService.update` aynı kilidi alır).
   */
  async update(
    communityId: string,
    dto: UpdatePlatformCommunityDto,
  ): Promise<PlatformCommunityResponse> {
    if (!isUUID(communityId)) throw notFound();
    return this.rejectTakenSlug(() =>
      this.dataSource.transaction(async (tx) => {
        const community = await tx.findOne(Community, {
          where: { id: communityId },
          lock: { mode: 'for_no_key_update' },
        });
        if (!community) throw notFound();

        community.name = dto.name ?? community.name;
        community.slug = dto.slug ?? community.slug;
        community.isActive = dto.isActive ?? community.isActive;
        community.searchText = buildCommunitySearchText(community);
        return this.toResponse(tx, await tx.save(community));
      }),
    );
  }

  /** Adres benzersizliğini veritabanı korur; aynı anda gelen iki istekten biri 409 alır. */
  private async rejectTakenSlug<T>(action: () => Promise<T>): Promise<T> {
    try {
      return await action();
    } catch (error) {
      if (isUniqueViolation(error, 'UQ_communities_slug')) {
        throw new AppException(
          ErrorCode.CommunitySlugTaken,
          'Bu adres başka bir toplulukta kullanılıyor.',
          HttpStatus.CONFLICT,
        );
      }
      throw error;
    }
  }

  private async toResponse(
    manager: EntityManager,
    community: Community,
  ): Promise<PlatformCommunityResponse> {
    const [response] = await this.withAdmins(manager, [community]);
    return response;
  }

  /** Yöneticileri bütün sayfa için tek sorguyla getirir; e-posta veritabanından okunmaz. */
  private async withAdmins(
    manager: EntityManager,
    communities: Community[],
  ): Promise<PlatformCommunityResponse[]> {
    const rows =
      communities.length === 0
        ? []
        : await manager
            .createQueryBuilder(Membership, 'membership')
            .innerJoin('membership.user', 'admin')
            .select([
              'membership.id',
              'membership.communityId',
              'admin.id',
              'admin.fullName',
            ])
            .where({
              communityId: In(communities.map((community) => community.id)),
              status: MembershipStatus.Approved,
              role: MembershipRole.Admin,
            })
            .orderBy(`admin.fullName COLLATE "${TURKISH_COLLATION}"`, 'ASC')
            .addOrderBy('membership.id', 'ASC')
            .getMany();

    const adminsOf = new Map<string, PlatformCommunityAdminResponse[]>();
    for (const { communityId, user } of rows) {
      if (!user) continue;
      const admins = adminsOf.get(communityId) ?? [];
      admins.push({ userId: user.id, fullName: user.fullName });
      adminsOf.set(communityId, admins);
    }

    return communities.map((community) => ({
      id: community.id,
      name: community.name,
      slug: community.slug,
      shortDescription: community.shortDescription,
      city: community.city,
      category: community.category,
      isActive: community.isActive,
      admins: adminsOf.get(community.id) ?? [],
    }));
  }
}

/**
 * Yönetici yapılacak kişiyi e-postasıyla bulur. Adresi doğrulanmamış hesap yönetici
 * yapılmaz (plan 3.4): biri başkasının adresiyle kayıt olup yöneticiliği beklerse
 * topluluğu ele geçirirdi.
 */
async function findFutureAdmin(
  tx: EntityManager,
  email: string,
): Promise<User> {
  const user = await tx.findOneBy(User, { email, deletedAt: IsNull() });
  if (!user) {
    throw new AppException(
      ErrorCode.UserNotFound,
      'Bu e-postayla kayıtlı bir hesap yok. Kişi önce hesap açmalı.',
      HttpStatus.NOT_FOUND,
    );
  }
  if (!user.emailVerifiedAt) {
    throw new AppException(
      ErrorCode.EmailNotVerified,
      'Bu kişi e-posta adresini henüz doğrulamamış. Doğruladıktan sonra yönetici yapılabilir.',
      HttpStatus.FORBIDDEN,
    );
  }
  return user;
}
