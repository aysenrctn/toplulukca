import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { CommunityPermission } from '../../modules/memberships/community-permission.js';
import {
  COMMUNITY_PERMISSIONS_KEY,
  type CommunityPermissionRequirement,
} from '../decorators/require-community-permission.decorator.js';
import {
  communityPermissionRequired,
  notFound,
  unauthenticated,
} from '../errors/app.exception.js';
import { SessionService } from '../session/session.service.js';
import { CommunityAccessService } from './community-access.service.js';

/**
 * `/manage/:communitySlug/...` altındaki her şey için (plan 3.2, 3.3, 3.4).
 * Controller seviyesinde uygulanır; tek tek endpoint'e eklemek unutulur:
 *
 *   @Controller('manage/:communitySlug/events')
 *   @UseGuards(CommunityAdminGuard)
 *   @RequireCommunityPermission(CommunityPermission.Events)
 *
 * İki soruyu sırayla sorar:
 * 1. Bu toplulukta yönetici mi? Değilse ya da topluluk yoksa 404
 *    (403 değil: kaynağın var olduğu bile sızmaz, plan 6). Oturum yoksa 401.
 *    Platform yöneticisi olmak burada yetki vermez (plan 3.1).
 * 2. Bu iş için izni var mı? Uç `@RequireCommunityPermission(...)` ile izin ister;
 *    yöneticide yoksa 403 COMMUNITY_PERMISSION_REQUIRED. İzinlerden birinin yettiği
 *    uçlar `@RequireAnyCommunityPermission(...)`, her yöneticiye açık uçlar
 *    `@AnyCommunityAdmin()` taşır.
 *
 * Bunlardan birini taşımayan uç çalışmaz (hata fırlatılır, istek 500 döner): izin
 * yazmayı unutmak, o ucu her yöneticiye açmak yerine testte ilk istekte fark edilir.
 *
 * Topluluğa `@CurrentCommunity()`, izinlere `@CurrentPermissions()` ile ulaşılır.
 */
@Injectable()
export class CommunityAdminGuard implements CanActivate {
  constructor(
    private readonly session: SessionService,
    private readonly access: CommunityAccessService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const user = await this.session.authenticate(request);
    if (!user) throw unauthenticated();

    const slug: unknown = request.params.communitySlug;
    const access =
      typeof slug === 'string'
        ? await this.access.findAdminAccess(user.id, slug)
        : null;
    if (!access) throw notFound();

    const required = this.reflector.getAllAndOverride<
      CommunityPermissionRequirement | undefined
    >(COMMUNITY_PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);
    if (!required) {
      throw new Error(
        `${context.getClass().name}.${context.getHandler().name}: yönetim ucu izin bildirmemiş. ` +
          '@RequireCommunityPermission(...) ya da @AnyCommunityAdmin() ekleyin.',
      );
    }
    const has = (permission: CommunityPermission) =>
      access.permissions.includes(permission);
    const allowed =
      required.match === 'any'
        ? required.permissions.some(has)
        : required.permissions.every(has);
    if (!allowed) throw communityPermissionRequired();

    request.currentUser = user;
    request.currentCommunity = access.community;
    request.currentCommunityPermissions = access.permissions;
    return true;
  }
}
