import { HttpStatus, ValidationPipe } from '@nestjs/common';
import type { ValidationError } from 'class-validator';
import { AppException, type ErrorDetail } from '../errors/app.exception.js';
import { ErrorCode } from '../errors/error-codes.js';

/**
 * Global doğrulama (plan 6):
 * - `whitelist` + `forbidNonWhitelisted`: DTO'da tanımlı olmayan alan kabul edilmez.
 * - `transform`: gelen düz JSON, DTO sınıfına çevrilir (sayılar, varsayılan değerler).
 * - Hatalar tek biçimde döner: 400 VALIDATION_ERROR + `details: [{ field, message }]`.
 *
 * DTO'lardaki her kurala Türkçe `message` yazılır; kullanıcı bu metni görür.
 */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    stopAtFirstError: true,
    exceptionFactory: (errors) =>
      new AppException(
        ErrorCode.ValidationError,
        'Gönderilen bilgiler geçersiz.',
        HttpStatus.BAD_REQUEST,
        flatten(errors),
      ),
  });
}

function flatten(errors: ValidationError[], parent = ''): ErrorDetail[] {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    const own = Object.entries(error.constraints ?? {}).map(
      ([rule, message]) => ({
        field,
        // forbidNonWhitelisted'ın kendi mesajı İngilizcedir; Türkçesini biz yazarız.
        message:
          rule === 'whitelistValidation' ? 'Bu alan kabul edilmiyor.' : message,
      }),
    );
    return [...own, ...flatten(error.children ?? [], field)];
  });
}
