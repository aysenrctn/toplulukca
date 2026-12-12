import type { Community } from '../../modules/communities/entities/community.entity.js';
import type { User } from '../../modules/users/entities/user.entity.js';

// Guard'ların isteğe eklediği alanlar. Controller'da doğrudan değil,
// @CurrentUser() ve @CurrentCommunity() ile okunur.
declare module 'express-serve-static-core' {
  interface Request {
    currentUser?: User | null;
    currentCommunity?: Community;
  }
}
