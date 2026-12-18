import { HttpStatus } from '@nestjs/common';
import { type EntityManager, IsNull } from 'typeorm';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { User } from '../users/entities/user.entity.js';

/**
 * Yönetici yapılacak kişiyi e-postasıyla bulur. Adresi doğrulanmamış hesap yönetici
 * yapılmaz (plan 3.4): biri başkasının adresiyle kayıt olup yöneticiliği beklerse
 * topluluğu ele geçirirdi.
 */
export async function findFutureAdmin(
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
