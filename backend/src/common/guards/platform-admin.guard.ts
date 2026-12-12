import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { forbidden, unauthenticated } from '../errors/app.exception.js';
import { SessionService } from '../session/session.service.js';

/**
 * `/platform/...` altındaki her şey için (plan 3.2): oturum + `is_platform_admin`.
 * Oturum yoksa 401, platform yöneticisi değilse 403. Tek başına yeterlidir;
 * ayrıca JwtAuthGuard eklemek gerekmez.
 */
@Injectable()
export class PlatformAdminGuard implements CanActivate {
  constructor(private readonly session: SessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const user = await this.session.authenticate(request);
    if (!user) throw unauthenticated();
    if (!user.isPlatformAdmin) throw forbidden();
    request.currentUser = user;
    return true;
  }
}
