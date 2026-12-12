import { type ExecutionContext, createParamDecorator } from '@nestjs/common';
import type { Request } from 'express';
import type { Community } from '../../modules/communities/entities/community.entity.js';

/**
 * CommunityAdminGuard'ın bulduğu topluluk (URL'deki `:communitySlug`).
 * Alt kaynaklar her zaman bu topluluğun kimliğiyle birlikte sorgulanır (plan 3.3).
 */
export const CurrentCommunity = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Community => {
    const community = context
      .switchToHttp()
      .getRequest<Request>().currentCommunity;
    if (!community) {
      throw new Error(
        '@CurrentCommunity() yalnızca CommunityAdminGuard ile kullanılır.',
      );
    }
    return community;
  },
);
