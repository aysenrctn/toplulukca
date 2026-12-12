import { SetMetadata } from '@nestjs/common';

export const RATE_LIMIT_KIND = 'toplulukca:rate-limit-kind';

/** Kendi istek sınırı olan uçlar (plan 7.2.3). */
export type RateLimitKind =
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'reset-password'
  | 'resend-verification'
  | 'change-password';

/**
 * Ucu, plan 7.2.3'teki özel sınırlara bağlar:
 *
 *   @Post('login')
 *   @RateLimit('login')
 *
 * Bu işaret olmayan uçlara genel sınır uygulanır (oturum varsa kullanıcı, yoksa IP başına).
 */
export const RateLimit = (kind: RateLimitKind) =>
  SetMetadata(RATE_LIMIT_KIND, kind);
