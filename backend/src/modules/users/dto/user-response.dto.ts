import type { User } from '../entities/user.entity.js';

/**
 * Kullanıcının KENDİ hesabı için dönen yanıt (`/auth/me`, `/me`, kayıt ve giriş).
 * Yanıtlar entity'den değil buradan üretilir (plan 6): `passwordHash`, `tokenVersion`
 * gibi alanlar hiçbir zaman dönmez. Başka kullanıcılara ait yanıtlarda bu biçim kullanılmaz;
 * onlarda e-posta ve telefon yer almaz.
 */
export interface UserResponse {
  id: string;
  email: string;
  /** E-posta adresi doğrulandı mı (plan 13, karar #11). */
  emailVerified: boolean;
  fullName: string;
  phone: string | null;
  city: string | null;
  isPlatformAdmin: boolean;
  emailNotificationsEnabled: boolean;
  createdAt: string;
}

export function toUserResponse(user: User): UserResponse {
  return {
    id: user.id,
    email: user.email,
    emailVerified: user.emailVerifiedAt !== null,
    fullName: user.fullName,
    phone: user.phone,
    city: user.city,
    isPlatformAdmin: user.isPlatformAdmin,
    emailNotificationsEnabled: user.emailNotificationsEnabled,
    createdAt: user.createdAt.toISOString(),
  };
}
