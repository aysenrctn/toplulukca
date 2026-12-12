import { Injectable } from '@nestjs/common';
import { type EntityManager, IsNull } from 'typeorm';
import { EmailVerificationToken } from './entities/email-verification-token.entity.js';
import { PasswordResetToken } from './entities/password-reset-token.entity.js';
import { generateToken, hashToken } from './token.util.js';

/** İki token tablosu aynı yapıdadır: hash, süre, tek kullanım. */
export type OneTimeTokenEntity =
  typeof PasswordResetToken | typeof EmailVerificationToken;

/**
 * Tek kullanımlık token'ların üretilmesi ve kullanılması (plan 7.2).
 * Metotlar `manager` alır: çağıran, token işlemini kendi transaction'ının parçası yapar.
 */
@Injectable()
export class OneTimeTokenService {
  /**
   * Kullanıcı için yeni token üretir ve bağlantıya konacak değeri döner.
   * Kullanıcının önceki kullanılmamış token'ları geçersiz olur: en son gönderilen bağlantı geçerlidir.
   */
  async issue(
    manager: EntityManager,
    entity: OneTimeTokenEntity,
    userId: string,
    ttlMs: number,
  ): Promise<string> {
    await this.invalidateAll(manager, entity, userId);

    const { token, tokenHash } = generateToken();
    await manager.insert(entity, {
      userId,
      tokenHash,
      expiresAt: new Date(Date.now() + ttlMs),
    });
    return token;
  }

  /**
   * Token'ı kullanılmış olarak işaretler ve sahibinin kimliğini döner; token yanlış,
   * süresi dolmuş ya da daha önce kullanılmışsa `null` döner.
   *
   * Tek sorguda koşullu güncellemedir (`WHERE used_at IS NULL`): aynı token'la aynı anda
   * gelen iki istekten yalnızca biri satırı günceller, diğeri `null` alır.
   */
  async consume(
    manager: EntityManager,
    entity: OneTimeTokenEntity,
    token: string,
  ): Promise<string | null> {
    const result = await manager
      .createQueryBuilder()
      .update(entity)
      .set({ usedAt: () => 'now()' })
      .where('token_hash = :tokenHash', { tokenHash: hashToken(token) })
      .andWhere('used_at IS NULL')
      .andWhere('expires_at > now()')
      .returning('user_id')
      .execute();

    const rows = result.raw as Array<{ user_id: string }>;
    return rows[0]?.user_id ?? null;
  }

  /** Kullanıcının kullanılmamış bütün token'larını geçersiz kılar. */
  async invalidateAll(
    manager: EntityManager,
    entity: OneTimeTokenEntity,
    userId: string,
  ): Promise<void> {
    await manager.update(
      entity,
      { userId, usedAt: IsNull() },
      { usedAt: () => 'now()' },
    );
  }
}
