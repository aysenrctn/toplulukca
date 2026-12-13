import type { Community } from '../../modules/communities/entities/community.entity.js';
import type { CommunityPermission } from '../../modules/memberships/community-permission.js';
import type { User } from '../../modules/users/entities/user.entity.js';

// Guard'ların isteğe eklediği alanlar. Controller'da doğrudan değil,
// @CurrentUser(), @CurrentCommunity() ve @CurrentPermissions() ile okunur.
declare module 'express-serve-static-core' {
  interface Request {
    currentUser?: User | null;
    currentCommunity?: Community;
    currentCommunityPermissions?: CommunityPermission[];
  }
}
