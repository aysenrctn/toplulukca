import type { INestApplication } from '@nestjs/common';
import { SESSION_COOKIE } from '../../src/common/session/session.constants.js';
import { SessionService } from '../../src/common/session/session.service.js';
import type { User } from '../../src/modules/users/entities/user.entity.js';

/**
 * Kullanıcı giriş yapmış gibi istek atmak için Cookie başlığı üretir:
 *
 *   await request(app.getHttpServer()).get('/api/v1/me').set('Cookie', await sessionCookie(app, user));
 */
export async function sessionCookie(
  app: INestApplication,
  user: Pick<User, 'id' | 'tokenVersion'>,
): Promise<string> {
  const token = await app.get(SessionService).sign(user);
  return `${SESSION_COOKIE}=${token}`;
}
