import {
  type CanActivate,
  type ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request, Response } from 'express';
import type { EnvironmentVariables } from '../../config/env.validation.js';
import { AppException } from '../errors/app.exception.js';
import { ErrorCode } from '../errors/error-codes.js';
import { SESSION_COOKIE } from '../session/session.constants.js';
import { RATE_LIMIT_KIND, type RateLimitKind } from './rate-limit.decorator.js';
import { RateLimitStore } from './rate-limit.store.js';

const ONE_HOUR_MS = 60 * 60 * 1000;

/**
 * Başarılı isteği IP başına toplam sayaca yazılmayan uçlar (plan 7.2.3, karar #20).
 * `register` ve `forgot-password` burada yoktur, her istekleri sayılır: ikisi de oturumsuz
 * çağrılır ve e-posta gönderir; `forgot-password` adres kayıtlı olmasa da 204 döner.
 */
const SUCCESS_NOT_COUNTED: ReadonlySet<RateLimitKind> = new Set<RateLimitKind>([
  'login',
  'reset-password',
  'resend-verification',
  'change-password',
]);

/** [sayaç anahtarı, sınır, pencere (ms; verilmezse bir dakika)] */
type Counter = [key: string, limit: number, windowMs?: number];

/**
 * İstek sınırı (plan 7.2.3); bütün uçlara uygulanır.
 *
 * | Uç                                  | Sayaç neye göre                 | Pencere  |
 * |-------------------------------------|---------------------------------|----------|
 * | @RateLimit işaretli uçlar           | IP + e-posta (bkz. subjectOf)   | 1 dakika |
 * | @RateLimit işaretli uçların toplamı | IP; yalnızca başarısız denemeler | 1 dakika |
 * | şifremi unuttum (ek sınır)          | e-posta, IP'den bağımsız        | 1 saat   |
 * | diğer uçlar, oturum varsa           | kullanıcı                       | 1 dakika |
 * | diğer uçlar, oturum yoksa           | IP                              | 1 dakika |
 *
 * Saatlik sınır, farklı IP'lerden tek bir adrese sürekli sıfırlama e-postası gönderilmesini önler.
 * Bilinen yan etkisi: sınırı dolduran biri o adresin sıfırlama isteğini bir saatliğine engelleyebilir
 * (plan 7.2.3'teki not).
 *
 * Giriş sınırı IP + e-postaya göre sayıldığı için aynı ağdaki (kampüs, yurt) farklı kişiler
 * birbirini engellemez; tek bir hesaba şifre deneyen kişi yine durdurulur.
 * Sınır aşılınca 429 TOO_MANY_REQUESTS ve `Retry-After` (saniye) döner.
 *
 * Toplam (IP) sayacı ortak IP'lerde doğru şifreyle girenlerle dolmasın diye yalnızca başarısız
 * denemeleri tutar. İstek gelince sayılır, yanıt başarılıysa geri düşülür (bkz. SUCCESS_NOT_COUNTED);
 * tersi yapılsaydı aynı anda gönderilen istekler sonuçları belli olana kadar sınırsız geçerdi.
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly limits: Record<
    RateLimitKind | 'authIp' | 'user' | 'ip',
    number
  >;
  private readonly forgotPasswordPerEmailHourly: number;

  constructor(
    private readonly reflector: Reflector,
    private readonly store: RateLimitStore,
    private readonly jwt: JwtService,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.limits = {
      login: config.get('RATE_LIMIT_LOGIN', { infer: true }),
      register: config.get('RATE_LIMIT_REGISTER', { infer: true }),
      'forgot-password': config.get('RATE_LIMIT_FORGOT_PASSWORD', {
        infer: true,
      }),
      'reset-password': config.get('RATE_LIMIT_RESET_PASSWORD', {
        infer: true,
      }),
      'resend-verification': config.get('RATE_LIMIT_RESEND_VERIFICATION', {
        infer: true,
      }),
      // Mevcut şifreyi deneme yanılmayla bulmak, girişle aynı saldırıdır; sınırı da aynıdır.
      'change-password': config.get('RATE_LIMIT_LOGIN', { infer: true }),
      authIp: config.get('RATE_LIMIT_AUTH_IP', { infer: true }),
      user: config.get('RATE_LIMIT_USER', { infer: true }),
      ip: config.get('RATE_LIMIT_IP', { infer: true }),
    };
    this.forgotPasswordPerEmailHourly = config.get(
      'RATE_LIMIT_FORGOT_PASSWORD_PER_EMAIL_HOURLY',
      { infer: true },
    );
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const kind = this.reflector.getAllAndOverride<RateLimitKind | undefined>(
      RATE_LIMIT_KIND,
      [context.getHandler(), context.getClass()],
    );

    // Sayaçlar sırayla işlenir ve ilk aşılan sınırda durulur. Toplam (IP) sayacı önce gelir:
    // sınırı aşmış bir IP, her istekte başka e-posta yazarak yeni sayaç açtıramaz.
    const now = Date.now();
    const response = context.switchToHttp().getResponse<Response>();
    let retryAfter = 0;
    for (const [key, limit, windowMs] of this.countersFor(request, kind)) {
      retryAfter = this.store.hit(key, limit, now, windowMs);
      if (retryAfter > 0) break;
    }
    if (retryAfter === 0) {
      if (kind && SUCCESS_NOT_COUNTED.has(kind)) {
        const authIpKey = this.authIpKey(request);
        response.once('finish', () => {
          if (response.statusCode < 400) this.store.refund(authIpKey, now);
        });
      }
      return true;
    }

    response.header('Retry-After', String(retryAfter));
    throw new AppException(
      ErrorCode.TooManyRequests,
      'Çok fazla istek gönderdiniz. Biraz sonra tekrar deneyin.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  /** `request.ip`, TRUST_PROXY ayarına göre gerçek IP'dir (bkz. app.setup.ts). */
  private ipOf(request: Request): string {
    return request.ip ?? 'bilinmeyen';
  }

  private authIpKey(request: Request): string {
    return `auth-ip:${this.ipOf(request)}`;
  }

  private countersFor(
    request: Request,
    kind: RateLimitKind | undefined,
  ): Counter[] {
    const ip = this.ipOf(request);

    if (kind) {
      const own = `${kind}:${this.subjectOf(kind, request, ip)}`;
      const counters: Counter[] = [
        [this.authIpKey(request), this.limits.authIp],
        [own, this.limits[kind]],
      ];
      const email = this.emailOf(request);
      if (kind === 'forgot-password' && email !== '') {
        counters.push([
          `forgot-password-email:${email}`,
          this.forgotPasswordPerEmailHourly,
          ONE_HOUR_MS,
        ]);
      }
      return counters;
    }

    const userId = this.userIdOf(request);
    return userId
      ? [[`user:${userId}`, this.limits.user]]
      : [[`ip:${ip}`, this.limits.ip]];
  }

  /** Uca özel sayacın neye göre tutulduğu (plan 7.2.3). */
  private subjectOf(kind: RateLimitKind, request: Request, ip: string): string {
    switch (kind) {
      case 'reset-password':
        return ip;
      case 'resend-verification':
      case 'change-password':
        // Gövdede e-posta yoktur; oturumdaki kullanıcıya göre sayılır.
        return this.userIdOf(request) ?? ip;
      default:
        return `${ip}:${this.emailOf(request)}`;
    }
  }

  /** Sayaç anahtarı için e-posta: küçük harf, boşluksuz (plan 7.2.3). */
  private emailOf(request: Request): string {
    const email = (request.body as { email?: unknown } | undefined)?.email;
    return typeof email === 'string'
      ? email.trim().toLowerCase().slice(0, 254)
      : '';
  }

  /**
   * Cookie'deki token'ın imzası geçerliyse kullanıcı kimliği. Veritabanına gitmez;
   * sahte ya da süresi dolmuş token kullanıcı sayacı açamaz, IP'ye sayılır.
   */
  private userIdOf(request: Request): string | null {
    const cookies = request.cookies as Record<string, unknown> | undefined;
    const token = cookies?.[SESSION_COOKIE];
    if (typeof token !== 'string' || token === '') return null;
    try {
      const payload = this.jwt.verify<{ sub?: unknown }>(token);
      return typeof payload.sub === 'string' ? payload.sub : null;
    } catch {
      return null;
    }
  }
}
