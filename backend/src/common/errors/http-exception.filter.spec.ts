import { jest } from '@jest/globals';
import {
  BadRequestException,
  HttpStatus,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AppException, forbidden, notFound } from './app.exception.js';
import { ErrorCode } from './error-codes.js';
import { HttpExceptionFilter } from './http-exception.filter.js';

describe('HttpExceptionFilter', () => {
  const filter = new HttpExceptionFilter();

  it('AppException: kod, mesaj ve durum olduğu gibi döner', () => {
    const error = new AppException(
      ErrorCode.EventFull,
      'Etkinliğin kontenjanı doldu.',
      HttpStatus.CONFLICT,
    );

    expect(filter.toBody(error)).toEqual({
      statusCode: 409,
      code: 'EVENT_FULL',
      message: 'Etkinliğin kontenjanı doldu.',
    });
  });

  it('AppException: details varsa eklenir', () => {
    const error = new AppException(
      ErrorCode.ValidationError,
      'Gönderilen bilgiler geçersiz.',
      HttpStatus.BAD_REQUEST,
      [{ field: 'email', message: 'Geçerli bir e-posta girin.' }],
    );

    expect(filter.toBody(error).details).toEqual([
      { field: 'email', message: 'Geçerli bir e-posta girin.' },
    ]);
  });

  it('kısa yollar doğru kod ve durumu üretir', () => {
    expect(filter.toBody(forbidden())).toMatchObject({
      statusCode: 403,
      code: 'FORBIDDEN',
    });
    expect(filter.toBody(notFound())).toMatchObject({
      statusCode: 404,
      code: 'NOT_FOUND',
    });
  });

  it("NestJS'in kendi hatalarını durum koduna göre çevirir", () => {
    expect(filter.toBody(new NotFoundException('Cannot GET /x'))).toEqual({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Aradığınız sayfa bulunamadı.',
    });
    expect(
      filter.toBody(new BadRequestException('Unexpected token')),
    ).toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' });
    expect(filter.toBody(new ServiceUnavailableException())).toMatchObject({
      statusCode: 503,
      code: 'SERVICE_UNAVAILABLE',
    });
    expect(filter.toBody(new PayloadTooLargeException())).toMatchObject({
      statusCode: 413,
      code: 'VALIDATION_ERROR',
    });
  });

  it('beklenmeyen hatada ayrıntı sızdırmaz, yalnızca loglar', () => {
    const log = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);

    const body = filter.toBody(
      new Error('relation "users" does not exist; password=gizli'),
    );

    expect(body).toEqual({
      statusCode: 500,
      code: 'INTERNAL_ERROR',
      message: 'Beklenmeyen bir hata oluştu.',
    });
    expect(JSON.stringify(body)).not.toContain('gizli');
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});
