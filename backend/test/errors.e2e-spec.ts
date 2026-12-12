import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsEmail, IsString, MinLength, ValidateNested } from 'class-validator';
import request from 'supertest';
import { PaginationQueryDto } from '../src/common/dto/pagination-query.dto.js';
import { paginate } from '../src/common/utils/paginate.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

class AddressDto {
  @IsString({ message: 'Şehir metin olmalı.' })
  @MinLength(2, { message: 'Şehir en az 2 karakter olmalı.' })
  city: string;
}

class ProbeDto {
  @IsEmail({}, { message: 'Geçerli bir e-posta adresi girin.' })
  email: string;

  @IsString({ message: 'Ad metin olmalı.' })
  @MinLength(2, { message: 'Ad en az 2 karakter olmalı.' })
  fullName: string;

  @ValidateNested()
  @Type(() => AddressDto)
  address: AddressDto;
}

// Yalnızca bu testte var olan uçlar: hata biçimini ve doğrulamayı dener.
@Controller('probe-errors')
class ErrorProbeController {
  @Post('echo')
  echo(@Body() body: ProbeDto) {
    return { email: body.email, isDto: body instanceof ProbeDto };
  }

  @Get('list')
  list(@Query() query: PaginationQueryDto) {
    return paginate(['a'], 1, query);
  }

  @Get('boom')
  boom(): never {
    throw new Error('veritabanı parolası: cok-gizli');
  }
}

describe('Hata biçimi ve doğrulama', () => {
  let testApp: TestApp;
  const http = () => request(testApp.app.getHttpServer());
  const valid = {
    email: 'kisi@example.com',
    fullName: 'Test Kişi',
    address: { city: 'Balıkesir' },
  };

  beforeAll(async () => {
    testApp = await createTestApp({ controllers: [ErrorProbeController] });
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  it('olmayan adres 404 NOT_FOUND döner (tek tip biçimde)', async () => {
    const response = await http().get('/api/v1/boyle-bir-yol-yok').expect(404);

    expect(response.body).toEqual({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Aradığınız sayfa bulunamadı.',
    });
  });

  it('geçerli gövde DTO sınıfına çevrilir', async () => {
    const response = await http()
      .post('/api/v1/probe-errors/echo')
      .send(valid)
      .expect(201);

    expect(response.body).toEqual({ email: 'kisi@example.com', isDto: true });
  });

  it('doğrulama hatası 400 VALIDATION_ERROR ve alan bazlı details döner', async () => {
    const response = await http()
      .post('/api/v1/probe-errors/echo')
      .send({ email: 'e-posta-degil', fullName: 'A', address: { city: 'X' } })
      .expect(400);

    expect(response.body).toEqual({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Gönderilen bilgiler geçersiz.',
      details: [
        { field: 'email', message: 'Geçerli bir e-posta adresi girin.' },
        { field: 'fullName', message: 'Ad en az 2 karakter olmalı.' },
        { field: 'address.city', message: 'Şehir en az 2 karakter olmalı.' },
      ],
    });
  });

  it("DTO'da tanımlı olmayan alanı reddeder", async () => {
    const response = await http()
      .post('/api/v1/probe-errors/echo')
      .send({ ...valid, isPlatformAdmin: true })
      .expect(400);

    expect(response.body).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [
        { field: 'isPlatformAdmin', message: 'Bu alan kabul edilmiyor.' },
      ],
    });
  });

  it('bozuk JSON gövdesi 400 döner, ayrıntı sızdırmaz', async () => {
    const response = await http()
      .post('/api/v1/probe-errors/echo')
      .set('Content-Type', 'application/json')
      .send('{ "email": ')
      .expect(400);

    expect(response.body).toEqual({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'İstek okunamadı.',
    });
  });

  it('beklenmeyen hata 500 INTERNAL_ERROR döner, iç ayrıntıyı sızdırmaz', async () => {
    const response = await http().get('/api/v1/probe-errors/boom').expect(500);

    expect(response.body).toEqual({
      statusCode: 500,
      code: 'INTERNAL_ERROR',
      message: 'Beklenmeyen bir hata oluştu.',
    });
    expect(response.text).not.toContain('cok-gizli');
  });

  describe('sayfalama parametreleri', () => {
    it('verilmezse varsayılanları kullanır', async () => {
      const response = await http()
        .get('/api/v1/probe-errors/list')
        .expect(200);

      expect(response.body).toEqual({
        items: ['a'],
        meta: { page: 1, limit: 20, total: 1 },
      });
    });

    it('metin olarak gelen sayıları sayıya çevirir', async () => {
      const response = await http()
        .get('/api/v1/probe-errors/list?page=3&limit=50')
        .expect(200);

      expect(response.body).toMatchObject({
        meta: { page: 3, limit: 50, total: 1 },
      });
    });

    it.each(['limit=51', 'limit=0', 'page=0', 'page=abc', 'page=1.5'])(
      '%s reddedilir',
      async (query) => {
        const response = await http()
          .get('/api/v1/probe-errors/list?' + query)
          .expect(400);

        expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' });
      },
    );
  });
});
