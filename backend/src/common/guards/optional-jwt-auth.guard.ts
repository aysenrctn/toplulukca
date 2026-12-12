import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { SessionService } from '../session/session.service.js';

/**
 * Oturum varsa kullanıcıyı ekler, yoksa hata vermez (`@CurrentUser()` → null).
 * Herkese açık ama kişiye göre değişen yanıtlar içindir (plan 14, `viewer` bloğu).
 * Geçersiz ya da süresi dolmuş cookie, oturum yokmuş gibi ele alınır.
 */
@Injectable()
export class OptionalJwtAuthGuard implements CanActivate {
  constructor(private readonly session: SessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    request.currentUser = await this.session.authenticate(request);
    return true;
  }
}
