import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Community } from '../../modules/communities/entities/community.entity.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from '../../modules/memberships/entities/membership.entity.js';

@Injectable()
export class CommunityAccessService {
  constructor(
    @InjectRepository(Community)
    private readonly communities: Repository<Community>,
    @InjectRepository(Membership)
    private readonly memberships: Repository<Membership>,
  ) {}

  /**
   * Kullanıcı bu topluluğun yöneticisiyse topluluğu, değilse `null` döner.
   * Yöneticilik = onaylı üyelik (APPROVED) + ADMIN rolü; ikisi birlikte aranır ve
   * her istekte veritabanından okunur (yetkisi alınan kişi anında düşer).
   * Topluluk yoksa da `null` döner; böylece "var ama senin değil" bilgisi sızmaz.
   */
  async findManagedCommunity(
    userId: string,
    communitySlug: string,
  ): Promise<Community | null> {
    const community = await this.communities.findOneBy({ slug: communitySlug });
    if (!community) return null;

    const isAdmin = await this.memberships.existsBy({
      communityId: community.id,
      userId,
      status: MembershipStatus.Approved,
      role: MembershipRole.Admin,
    });
    return isAdmin ? community : null;
  }
}
