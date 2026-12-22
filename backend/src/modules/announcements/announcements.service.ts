import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { DataSource, type FindOptionsOrder, Repository } from 'typeorm';
import { notFound } from '../../common/errors/app.exception.js';
import {
  type PageQuery,
  type Paginated,
  paginate,
  skipTake,
} from '../../common/utils/paginate.js';
import { isSlug } from '../../common/utils/slugify.js';
import { Community } from '../communities/entities/community.entity.js';
import { MembershipsService } from '../memberships/memberships.service.js';
import {
  type AnnouncementListResponse,
  type ManagedAnnouncementResponse,
  toAnnouncementResponse,
  toManagedAnnouncementResponse,
} from './dto/announcement-responses.dto.js';
import type {
  CreateAnnouncementDto,
  UpdateAnnouncementDto,
} from './dto/announcement-write.dto.js';
import {
  Announcement,
  AnnouncementStatus,
  AnnouncementVisibility,
} from './entities/announcement.entity.js';

const NEWEST_FIRST: FindOptionsOrder<Announcement> = {
  publishedAt: 'DESC',
  id: 'DESC',
};

/**
 * Duyurular (plan 7.6). Yönetim işlemleri duyuruyu `id` **ve** topluluk kimliğiyle arar:
 * başka topluluğun duyurusu, var olmayan duyuruyla aynı 404'ü verir.
 */
@Injectable()
export class AnnouncementsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Announcement)
    private readonly announcements: Repository<Announcement>,
    @InjectRepository(Community)
    private readonly communities: Repository<Community>,
    private readonly memberships: MembershipsService,
  ) {}

  /**
   * `GET /communities/:slug/announcements`: yayındaki duyurular. Üyelere özel olanlar
   * onaylı üye değilse sorguya hiç girmez; yalnızca sayıları döner.
   */
  async findPublic(
    communitySlug: string,
    query: PageQuery,
    userId: string | null,
  ): Promise<AnnouncementListResponse> {
    const community = isSlug(communitySlug)
      ? await this.communities.findOneBy({
          slug: communitySlug,
          isActive: true,
        })
      : null;
    if (!community) throw notFound();

    const isMember =
      userId !== null &&
      (await this.memberships.isApprovedMember(userId, community.id));
    const published = {
      communityId: community.id,
      status: AnnouncementStatus.Published,
    };
    const [[items, total], membersOnlyCount] = await Promise.all([
      this.announcements.findAndCount({
        where: isMember
          ? published
          : { ...published, visibility: AnnouncementVisibility.Public },
        order: NEWEST_FIRST,
        ...skipTake(query),
      }),
      isMember
        ? 0
        : this.announcements.countBy({
            ...published,
            visibility: AnnouncementVisibility.MembersOnly,
          }),
    ]);
    return {
      ...paginate(items.map(toAnnouncementResponse), total, query),
      membersOnlyCount,
    };
  }

  /** Yayından kaldırılanlar dahil, en yeni önce. */
  async findPage(
    communityId: string,
    query: PageQuery,
  ): Promise<Paginated<ManagedAnnouncementResponse>> {
    const [items, total] = await this.announcements.findAndCount({
      where: { communityId },
      order: NEWEST_FIRST,
      ...skipTake(query),
    });
    return paginate(items.map(toManagedAnnouncementResponse), total, query);
  }

  async findOne(
    communityId: string,
    announcementId: string,
  ): Promise<ManagedAnnouncementResponse> {
    const announcement = isUUID(announcementId)
      ? await this.announcements.findOneBy({ id: announcementId, communityId })
      : null;
    if (!announcement) throw announcementNotFound();
    return toManagedAnnouncementResponse(announcement);
  }

  /** Hemen yayımlanır; taslak durumu yoktur (plan 5.5). */
  async create(
    communityId: string,
    authorId: string,
    dto: CreateAnnouncementDto,
  ): Promise<ManagedAnnouncementResponse> {
    const saved = await this.announcements.save(
      this.announcements.create({
        communityId,
        authorId,
        title: dto.title,
        content: dto.content,
        visibility: dto.visibility,
        status: AnnouncementStatus.Published,
        publishedAt: new Date(),
      }),
    );
    return toManagedAnnouncementResponse(saved);
  }

  /** Yalnızca gönderilen alanlar değişir; yayından kaldırılmış duyuru da düzenlenebilir. */
  update(
    communityId: string,
    announcementId: string,
    dto: UpdateAnnouncementDto,
  ): Promise<ManagedAnnouncementResponse> {
    return this.change(communityId, announcementId, (announcement) => {
      if (dto.title !== undefined) announcement.title = dto.title;
      if (dto.content !== undefined) announcement.content = dto.content;
      if (dto.visibility !== undefined) {
        announcement.visibility = dto.visibility;
      }
    });
  }

  /**
   * Yayımlar ya da yayından kaldırır; zaten o durumdaysa değişiklik yapmadan döner.
   * Yeniden yayımlanan duyuru ilk yayın tarihini korur: eski duyuru en üste çıkmaz.
   */
  setStatus(
    communityId: string,
    announcementId: string,
    status: AnnouncementStatus,
  ): Promise<ManagedAnnouncementResponse> {
    return this.change(communityId, announcementId, (announcement) => {
      announcement.status = status;
    });
  }

  /** Satırı kilitleyip değiştirir; aynı anda çalışan iki yönetici birbirini ezmez. */
  private change(
    communityId: string,
    announcementId: string,
    apply: (announcement: Announcement) => void,
  ): Promise<ManagedAnnouncementResponse> {
    return this.dataSource.transaction(async (tx) => {
      const announcement = isUUID(announcementId)
        ? await tx.findOne(Announcement, {
            where: { id: announcementId, communityId },
            lock: { mode: 'for_no_key_update' },
          })
        : null;
      if (!announcement) throw announcementNotFound();
      apply(announcement);
      return toManagedAnnouncementResponse(await tx.save(announcement));
    });
  }
}

const announcementNotFound = () => notFound('Duyuru bulunamadı.');
