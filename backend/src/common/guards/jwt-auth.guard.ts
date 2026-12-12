import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { unauthenticated } from '../errors/app.exception.js';
import { SessionService } from '../session/session.service.js';

/** Geçerli oturum şart. Yoksa 401 UNAUTHENTICATED. Kullanıcıya `@CurrentUser()` ile ulaşılır. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly session: SessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const user = await this.session.authenticate(request);
    if (!user) throw unauthenticated();
    request.currentUser = user;
    return true;
  }
}
