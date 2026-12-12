import { createHash, randomBytes } from 'node:crypto';

/**
 * Tek kullanımlık bağlantı token'ı (şifre sıfırlama, e-posta doğrulama).
 * `token` yalnızca e-postadaki bağlantıda bulunur; veritabanına `tokenHash` yazılır (plan 5.2).
 * Veritabanı sızsa bile içindeki hash'lerle bağlantı üretilemez.
 */
export function generateToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, tokenHash: hashToken(token) };
}

/**
 * Token 256 bit rastgele olduğu için tahmin edilemez; şifrelerdeki gibi yavaş bir hash
 * (argon2) gerekmez, SHA-256 yeterlidir.
 */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
