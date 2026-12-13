import { type ExecutionContext, createParamDecorator } from '@nestjs/common';
import type { Request } from 'express';
import type { CommunityPermission } from '../../modules/memberships/community-permission.js';

/**
 * Oturumdaki yöneticinin, URL'deki topluluktaki izinleri (CommunityAdminGuard okur).
 * Yanıtı izne göre daraltan uçlar içindir (ör. panel özeti, plan 3.4).
 */
export const CurrentPermissions = createParamDecorator(
  (_data: unknown, context: ExecutionContext): CommunityPermission[] => {
    const permissions = context
      .switchToHttp()
      .getRequest<Request>().currentCommunityPermissions;
    if (!permissions) {
      throw new Error(
        '@CurrentPermissions() yalnızca CommunityAdminGuard ile kullanılır.',
      );
    }
    return permissions;
  },
);
