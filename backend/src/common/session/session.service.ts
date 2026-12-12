import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import type { CookieOptions, Request, Response } from 'express';
import { Repository } from 'typeorm';
import {
  type EnvironmentVariables,
  NodeEnv,
} from '../../config/env.validation.js';
import { User } from '../../modules/users/entities/user.entity.js';
import { SESSION_COOKIE, SESSION_TTL_SECONDS } from './session.constants.js';

/** JWT içeriği (plan 7.2.1). Rol ya da yöneticilik bilgisi bilerek yoktur. */
interface SessionPayload {
  /** Kullanıcı kimliği. */
  sub: string;
  /** Token üretildiği andaki `users.token_version`. */
  tv: number;
}

/**
 * Oturum: JWT üretir, cookie'ye yazar ve istekteki cookie'den kullanıcıyı bulur.
 *
 * Kullanıcı her istekte veritabanından yüklenir (plan 7.2.1). Böylece:
 * - `token_version` artırılınca (çıkış, şifre değişikliği) eski oturumlar anında düşer,
 * - silinmiş hesap giriş yapmış sayılmaz,
 * - yetkiler token'dan değil veritabanından okunur.
 */
@Injectable()
export class SessionService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  /** Kullanıcı için oturum başlatır: token üretir ve cookie'ye yazar. */
  async start(
    response: Response,
    user: Pick<User, 'id' | 'tokenVersion'>,
  ): Promise<void> {
    const token = await this.sign(user);
    response.cookie(SESSION_COOKIE, token, {
      ...this.cookieOptions(),
      maxAge: SESSION_TTL_SECONDS * 1000,
    });
  }

  /** Oturum cookie'sini tarayıcıdan siler. */
  end(response: Response): void {
    response.clearCookie(SESSION_COOKIE, this.cookieOptions());
  }

  sign(user: Pick<User, 'id' | 'tokenVersion'>): Promise<string> {
    const payload: SessionPayload = { sub: user.id, tv: user.tokenVersion };
    return this.jwt.signAsync(payload);
  }

  /**
   * İstekteki cookie geçerliyse kullanıcıyı, değilse `null` döner. Hata fırlatmaz;
   * "giriş şart mı" kararını guard verir.
   */
  async authenticate(request: Request): Promise<User | null> {
    const cookies = request.cookies as Record<string, unknown> | undefined;
    const token = cookies?.[SESSION_COOKIE];
    if (typeof token !== 'string' || token === '') return null;

    let payload: SessionPayload;
    try {
      payload = await this.jwt.verifyAsync<SessionPayload>(token);
    } catch {
      return null; // imza yanlış, süre dolmuş ya da biçim bozuk
    }
    if (typeof payload.sub !== 'string' || typeof payload.tv !== 'number') {
      return null;
    }

    const user = await this.users.findOneBy({ id: payload.sub });
    if (!user || user.deletedAt !== null) return null;
    if (user.tokenVersion !== payload.tv) return null;
    return user;
  }

  private cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure:
        this.config.get('NODE_ENV', { infer: true }) === NodeEnv.Production,
      sameSite: 'lax',
      path: '/',
    };
  }
}
