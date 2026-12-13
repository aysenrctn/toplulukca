import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Community } from '../../modules/communities/entities/community.entity.js';
import { isSlug } from '../utils/slugify.js';
import {
  type CommunityPermission,
  sortPermissions,
} from '../../modules/memberships/community-permission.js';
import { AdminPermission } from '../../modules/memberships/entities/admin-permission.entity.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from '../../modules/memberships/entities/membership.entity.js';

/** Bir kullanıcının bir topluluktaki yöneticiliği: topluluk, üyelik satırı ve izinler. */
export interface CommunityAdminAccess {
  community: Community;
  membershipId: string;
  permissions: CommunityPermission[];
}

@Injectable()
export class CommunityAccessService {
  constructor(
    @InjectRepository(Community)
    private readonly communities: Repository<Community>,
    @InjectRepository(Membership)
    private readonly memberships: Repository<Membership>,
    @InjectRepository(AdminPermission)
    private readonly adminPermissions: Repository<AdminPermission>,
  ) {}

  /**
   * Kullanıcı bu topluluğun yöneticisiyse topluluğu ve izinlerini, değilse `null` döner.
   * Yöneticilik = onaylı üyelik (APPROVED) + ADMIN rolü; ikisi birlikte aranır.
   * Yöneticilik de izinler de her istekte veritabanından okunur: yetkisi ya da izni
   * alınan kişi bir sonraki istekte düşer (plan 3.4, test #35 ve #48).
   * Topluluk yoksa da `null` döner; böylece "var ama senin değil" bilgisi sızmaz.
   */
  async findAdminAccess(
    userId: string,
    communitySlug: string,
  ): Promise<CommunityAdminAccess | null> {
    if (!isSlug(communitySlug)) return null;
    const community = await this.communities.findOneBy({ slug: communitySlug });
    if (!community) return null;

    const membership = await this.memberships.findOne({
      select: { id: true },
      where: {
        communityId: community.id,
        userId,
        status: MembershipStatus.Approved,
        role: MembershipRole.Admin,
      },
    });
    if (!membership) return null;

    const rows = await this.adminPermissions.find({
      select: { permission: true },
      where: { membershipId: membership.id },
    });
    return {
      community,
      membershipId: membership.id,
      permissions: sortPermissions(rows.map((row) => row.permission)),
    };
  }
}
