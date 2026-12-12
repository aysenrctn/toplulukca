import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { AppException, type ErrorBody } from './app.exception.js';
import { ErrorCode } from './error-codes.js';

/** AppException dışındaki HttpException'lar (NestJS'in kendi hataları) için kod ve Türkçe metin. */
const BY_STATUS: Record<number, { code: ErrorCode; message: string }> = {
  400: { code: ErrorCode.ValidationError, message: 'İstek okunamadı.' },
  401: {
    code: ErrorCode.Unauthenticated,
    message: 'Bu işlem için giriş yapmanız gerekiyor.',
  },
  403: { code: ErrorCode.Forbidden, message: 'Bu işlem için yetkiniz yok.' },
  404: { code: ErrorCode.NotFound, message: 'Aradığınız sayfa bulunamadı.' },
  429: {
    code: ErrorCode.TooManyRequests,
    message: 'Çok fazla istek gönderdiniz. Biraz sonra tekrar deneyin.',
  },
  503: {
    code: ErrorCode.ServiceUnavailable,
    message: 'Hizmet şu anda kullanılamıyor.',
  },
};

const INTERNAL: ErrorBody = {
  statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
  code: ErrorCode.InternalError,
  message: 'Beklenmeyen bir hata oluştu.',
};

/**
 * Bütün hataları tek biçime çevirir (plan 6):
 *   { "statusCode": 409, "code": "EVENT_FULL", "message": "..." }
 *
 * Beklenmeyen hataların ayrıntısı (yığın izi, SQL) yanıta yazılmaz; yalnızca loglanır.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('HttpExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const body = this.toBody(exception);
    response.status(body.statusCode).json(body);
  }

  toBody(exception: unknown): ErrorBody {
    if (exception instanceof AppException) {
      return exception.toBody();
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const known = BY_STATUS[status];
      if (known) {
        return { statusCode: status, ...known };
      }
      if (status >= 400 && status < 500) {
        return {
          statusCode: status,
          code: ErrorCode.ValidationError,
          message: 'İstek kabul edilmedi.',
        };
      }
    }

    this.logger.error(
      exception instanceof Error ? exception.stack : String(exception),
    );
    return INTERNAL;
  }
}
