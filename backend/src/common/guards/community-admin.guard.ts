import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { notFound, unauthenticated } from '../errors/app.exception.js';
import { SessionService } from '../session/session.service.js';
import { CommunityAccessService } from './community-access.service.js';

/**
 * `/manage/:communitySlug/...` altındaki her şey için (plan 3.2, 3.3).
 * Controller seviyesinde uygulanır; tek tek endpoint'e eklemek unutulur:
 *
 *   @Controller('manage/:communitySlug/events')
 *   @UseGuards(CommunityAdminGuard)
 *
 * - Oturum yoksa 401.
 * - Kullanıcı bu topluluğun yöneticisi değilse ya da topluluk yoksa 404
 *   (403 değil: kaynağın var olduğu bile sızmaz, plan 6).
 * - Platform yöneticisi olmak burada yetki vermez (plan 3.1).
 * Topluluğa `@CurrentCommunity()` ile ulaşılır; ikinci sorgu gerekmez.
 */
@Injectable()
export class CommunityAdminGuard implements CanActivate {
  constructor(
    private readonly session: SessionService,
    private readonly access: CommunityAccessService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const user = await this.session.authenticate(request);
    if (!user) throw unauthenticated();

    const slug: unknown = request.params.communitySlug;
    const community =
      typeof slug === 'string'
        ? await this.access.findManagedCommunity(user.id, slug)
        : null;
    if (!community) throw notFound();

    request.currentUser = user;
    request.currentCommunity = community;
    return true;
  }
}
