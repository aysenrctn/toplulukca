import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { PasswordResetToken } from '../auth/entities/password-reset-token.entity.js';
import { OneTimeTokenService } from '../auth/one-time-token.service.js';
import { PasswordService } from '../auth/password.service.js';
import type { Community } from '../communities/entities/community.entity.js';
import {
  type CommunityPermission,
  sortPermissions,
} from '../memberships/community-permission.js';
import { AdminPermission } from '../memberships/entities/admin-permission.entity.js';
import {
  Membership,
  MembershipRole,
  MembershipStatus,
} from '../memberships/entities/membership.entity.js';
import type { ChangePasswordDto } from './dto/change-password.dto.js';
import type { UpdateProfileDto } from './dto/update-profile.dto.js';
import { User } from './entities/user.entity.js';

/** Adları Türkçe alfabeye göre sıralar (ç, ğ, ı, i, ö, ş, ü doğru yerde). */
const TURKISH = new Intl.Collator('tr');

/** Kullanıcının yönettiği bir topluluk ve oradaki izinleri. */
export interface ManagedCommunity {
  community: Community;
  permissions: CommunityPermission[];
}

/** Kullanıcının kendi hesabıyla ilgili işlemler (plan 7.3). Başka kullanıcıya dokunan metot yoktur. */
@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Membership)
    private readonly memberships: Repository<Membership>,
    @InjectRepository(AdminPermission)
    private readonly adminPermissions: Repository<AdminPermission>,
    private readonly dataSource: DataSource,
    private readonly passwords: PasswordService,
    private readonly tokens: OneTimeTokenService,
  ) {}

  /** Yalnızca gönderilen alanları değiştirir ve güncel kaydı döner. */
  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<User> {
    const changes: Partial<
      Pick<User, 'fullName' | 'phone' | 'city' | 'emailNotificationsEnabled'>
    > = {};
    if (dto.fullName !== undefined) changes.fullName = dto.fullName;
    if (dto.phone !== undefined) changes.phone = dto.phone || null;
    if (dto.city !== undefined) changes.city = dto.city || null;
    if (dto.emailNotificationsEnabled !== undefined) {
      changes.emailNotificationsEnabled = dto.emailNotificationsEnabled;
    }

    if (Object.keys(changes).length > 0) {
      await this.users.update({ id: userId }, changes);
    }
    return this.users.findOneByOrFail({ id: userId });
  }

  /**
   * Mevcut şifre doğruysa şifreyi değiştirir ve bütün oturumları geçersiz kılar (plan 7.2.1).
   * Dönen kayıtla çağıran, isteği yapan cihaza yeni cookie verir; diğer cihazlar düşer.
   */
  async changePassword(userId: string, dto: ChangePasswordDto): Promise<User> {
    const user = await this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.id = :userId', { userId })
      .getOneOrFail();

    const currentOk =
      !!user.passwordHash &&
      (await this.passwords.verify(user.passwordHash, dto.currentPassword));
    if (!currentOk) {
      throw new AppException(
        ErrorCode.WrongCurrentPassword,
        'Mevcut şifreniz hatalı.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const passwordHash = await this.passwords.hash(dto.newPassword);
    await this.dataSource.transaction(async (manager) => {
      await manager.update(
        User,
        { id: userId },
        { passwordHash, tokenVersion: () => 'token_version + 1' },
      );
      // Daha önce istenmiş bir şifre sıfırlama bağlantısı varsa artık kullanılamaz.
      await this.tokens.invalidateAll(manager, PasswordResetToken, userId);
    });

    return this.users.findOneByOrFail({ id: userId });
  }

  /**
   * Kullanıcının yöneticisi olduğu topluluklar ve her birindeki izinleri, ada göre sıralı.
   * Yöneticilik CommunityAdminGuard ile aynı koşulla aranır (onaylı üyelik + ADMIN rolü);
   * izinler de guard'ın okuduğu tablodan gelir. İki sorgu atılır, topluluk başına sorgu yoktur.
   */
  async findManagedCommunities(userId: string): Promise<ManagedCommunity[]> {
    const memberships = await this.memberships.find({
      where: {
        userId,
        status: MembershipStatus.Approved,
        role: MembershipRole.Admin,
      },
      relations: { community: true },
      order: { community: { id: 'ASC' } },
    });
    if (memberships.length === 0) return [];

    const rows = await this.adminPermissions.find({
      select: { membershipId: true, permission: true },
      where: { membershipId: In(memberships.map((m) => m.id)) },
    });
    const byMembership = new Map<string, CommunityPermission[]>();
    for (const row of rows) {
      const list = byMembership.get(row.membershipId) ?? [];
      list.push(row.permission);
      byMembership.set(row.membershipId, list);
    }

    return memberships
      .map((membership) => ({
        community: membership.community as Community,
        permissions: sortPermissions(byMembership.get(membership.id) ?? []),
      }))
      .sort((a, b) => TURKISH.compare(a.community.name, b.community.name));
  }
}
