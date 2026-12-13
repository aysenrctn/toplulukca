import { HttpException, HttpStatus } from '@nestjs/common';
import type { ErrorCode } from './error-codes.js';

export interface ErrorDetail {
  /** Hatalı alanın adı; iç içe alanlarda nokta ile (`address.city`). */
  field: string;
  message: string;
}

export interface ErrorBody {
  statusCode: number;
  code: ErrorCode;
  message: string;
  details?: ErrorDetail[];
}

/**
 * İş kuralı hataları için tek istisna türü (plan 7.1).
 * `code` sabittir (İngilizce), `message` kullanıcıya gösterilebilir (Türkçe).
 *
 *   throw new AppException(ErrorCode.EventFull, 'Etkinliğin kontenjanı doldu.', HttpStatus.CONFLICT);
 */
export class AppException extends HttpException {
  constructor(
    readonly code: ErrorCode,
    message: string,
    status: HttpStatus,
    readonly details?: ErrorDetail[],
  ) {
    super(message, status);
  }

  toBody(): ErrorBody {
    return {
      statusCode: this.getStatus(),
      code: this.code,
      message: this.message,
      ...(this.details ? { details: this.details } : {}),
    };
  }
}

/** Sık kullanılan hatalar için kısa yollar. */
export const unauthenticated = (
  message = 'Bu işlem için giriş yapmanız gerekiyor.',
) => new AppException('UNAUTHENTICATED', message, HttpStatus.UNAUTHORIZED);

export const forbidden = (message = 'Bu işlem için yetkiniz yok.') =>
  new AppException('FORBIDDEN', message, HttpStatus.FORBIDDEN);

export const notFound = (message = 'Aradığınız kayıt bulunamadı.') =>
  new AppException('NOT_FOUND', message, HttpStatus.NOT_FOUND);

export const communityPermissionRequired = (
  message = 'Bu işlem için gereken yönetici iznine sahip değilsiniz.',
) =>
  new AppException(
    'COMMUNITY_PERMISSION_REQUIRED',
    message,
    HttpStatus.FORBIDDEN,
  );
