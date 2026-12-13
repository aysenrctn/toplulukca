import { randomUUID } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThanOrEqual, Repository } from 'typeorm';
import { AppException, notFound } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { isSlug } from '../../common/utils/slugify.js';
import { Event, EventStatus } from '../events/entities/event.entity.js';
import { CommunityPermission } from '../memberships/community-permission.js';
import {
  Membership,
  MembershipStatus,
} from '../memberships/entities/membership.entity.js';
import type { ApplicationQuestion } from './application-question.js';
import type { CommunityOverviewResponse } from './dto/community-responses.dto.js';
import type { ApplicationQuestionDto } from './dto/update-community.dto.js';
import { Community } from './entities/community.entity.js';

/** Panel özetinde gösterilen yaklaşan etkinlik sayısı. */
const OVERVIEW_EVENT_LIMIT = 5;

/**
 * Topluluk sayfası, panel özeti ve başvuru soruları (plan 7.4). Topluluk açma, keşif ve
 * sayfa bilgilerini düzenleme, şehir ve kategori listeleri (`/meta`) eklenince buraya girer.
 */
@Injectable()
export class CommunitiesService {
  constructor(
    @InjectRepository(Community)
    private readonly communities: Repository<Community>,
    @InjectRepository(Membership)
    private readonly memberships: Repository<Membership>,
    @InjectRepository(Event)
    private readonly events: Repository<Event>,
  ) {}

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
   * Başvuru sorularını gönderilen listeyle değiştirir (plan 7.4, karar #1).
   * Kimliği var olan bir soruyla eşleşen öğe o sorunun düzenlenmiş hâlidir ve kimliğini
   * korur; diğerleri yeni sorudur ve kimliğini sunucu verir. Önceki başvuruların
   * cevapları kendi soru metnini taşıdığı için bundan etkilenmez.
   */
  async updateApplicationQuestions(
    community: Community,
    questions: ApplicationQuestionDto[],
  ): Promise<ApplicationQuestion[]> {
    const existingIds = new Set(
      community.applicationQuestions.map((question) => question.id),
    );
    const usedIds = new Set<string>();
    const updated = questions.map((question) => {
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

    await this.communities.update(
      { id: community.id },
      { applicationQuestions: updated },
    );
    return updated;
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
