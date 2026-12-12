import {
  type CanActivate,
  type ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { EnvironmentVariables } from '../../config/env.validation.js';
import { AppException } from '../errors/app.exception.js';
import { ErrorCode } from '../errors/error-codes.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF için `Origin` kontrolü (plan 7.2.2); bütün uçlara uygulanır.
 * Durum değiştiren isteklerde (POST, PUT, PATCH, DELETE) `Origin` başlığı varsa ve
 * sitenin adresi (APP_URL) değilse istek 403 CSRF_ORIGIN_MISMATCH ile reddedilir.
 *
 * Başlık yoksa istek geçer: tarayıcılar başka siteden gelen POST'ta `Origin` gönderir;
 * başlıksız istek tarayıcı dışından gelir (sunucudan sunucuya, komut satırı) ve
 * kullanıcının cookie'sini taşıyamaz.
 */
@Injectable()
export class OriginCheckGuard implements CanActivate {
  private readonly allowedOrigin: string;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    this.allowedOrigin = new URL(config.get('APP_URL', { infer: true })).origin;
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(request.method)) return true;

    const origin = request.headers.origin;
    if (origin === undefined || origin === this.allowedOrigin) return true;

    throw new AppException(
      ErrorCode.CsrfOriginMismatch,
      'Bu istek izin verilmeyen bir adresten geldi.',
      HttpStatus.FORBIDDEN,
    );
  }
}
