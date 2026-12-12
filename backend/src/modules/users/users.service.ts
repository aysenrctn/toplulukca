import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { PasswordResetToken } from '../auth/entities/password-reset-token.entity.js';
import { OneTimeTokenService } from '../auth/one-time-token.service.js';
import { PasswordService } from '../auth/password.service.js';
import { Community } from '../communities/entities/community.entity.js';
import {
  MembershipRole,
  MembershipStatus,
} from '../memberships/entities/membership.entity.js';
import type { ChangePasswordDto } from './dto/change-password.dto.js';
import type { UpdateProfileDto } from './dto/update-profile.dto.js';
import { User } from './entities/user.entity.js';

/** Kullanıcının kendi hesabıyla ilgili işlemler (plan 7.3). Başka kullanıcıya dokunan metot yoktur. */
@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Community)
    private readonly communities: Repository<Community>,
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
   * Kullanıcının yöneticisi olduğu topluluklar. Yöneticilik, `CommunityAdminGuard` ile aynı
   * koşulla aranır (onaylı üyelik + ADMIN rolü); listede görünen her topluluk yönetilebilir.
   */
  findManagedCommunities(userId: string): Promise<Community[]> {
    return this.communities
      .createQueryBuilder('community')
      .innerJoin(
        'memberships',
        'membership',
        'membership.community_id = community.id',
      )
      .where('membership.user_id = :userId', { userId })
      .andWhere('membership.status = :status', {
        status: MembershipStatus.Approved,
      })
      .andWhere('membership.role = :role', { role: MembershipRole.Admin })
      .orderBy('community.name', 'ASC')
      .addOrderBy('community.id', 'ASC')
      .getMany();
  }
}
