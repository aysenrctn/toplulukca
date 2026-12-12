import { jest } from '@jest/globals';
import type { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Response } from 'express';
import type { Repository } from 'typeorm';
import type { EnvironmentVariables } from '../../config/env.validation.js';
import type { User } from '../../modules/users/entities/user.entity.js';
import { SESSION_COOKIE } from './session.constants.js';
import { SessionService } from './session.service.js';

function createService(nodeEnv: string) {
  const config = { get: () => nodeEnv } as unknown as ConfigService<
    EnvironmentVariables,
    true
  >;
  return new SessionService(
    new JwtService({ secret: 'birim-testi-icin-otuz-iki-karakterlik-anahtar' }),
    config,
    {} as Repository<User>,
  );
}

function fakeResponse() {
  return { cookie: jest.fn(), clearCookie: jest.fn() };
}

describe('SessionService: cookie ayarları', () => {
  const user = { id: '7f1c2d1e-0000-4000-8000-000000000001', tokenVersion: 0 };

  it('canlıda cookie Secure, HttpOnly, SameSite=Lax ve 7 günlüktür', async () => {
    const response = fakeResponse();

    await createService('production').start(
      response as unknown as Response,
      user,
    );

    expect(response.cookie).toHaveBeenCalledWith(
      SESSION_COOKIE,
      expect.any(String),
      {
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      },
    );
  });

  it('geliştirmede (http://localhost) Secure kapalıdır, diğerleri aynıdır', async () => {
    const response = fakeResponse();

    await createService('development').start(
      response as unknown as Response,
      user,
    );

    expect(response.cookie).toHaveBeenCalledWith(
      SESSION_COOKIE,
      expect.any(String),
      expect.objectContaining({
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
      }),
    );
  });

  it('çıkışta cookie aynı ayarlarla silinir (tarayıcı ancak böyle siler)', () => {
    const response = fakeResponse();

    createService('production').end(response as unknown as Response);

    expect(response.clearCookie).toHaveBeenCalledWith(SESSION_COOKIE, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
    });
  });
});
