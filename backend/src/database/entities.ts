import { Announcement } from '../modules/announcements/entities/announcement.entity.js';
import { EmailVerificationToken } from '../modules/auth/entities/email-verification-token.entity.js';
import { PasswordResetToken } from '../modules/auth/entities/password-reset-token.entity.js';
import { Community } from '../modules/communities/entities/community.entity.js';
import { Event } from '../modules/events/entities/event.entity.js';
import { AdminPermission } from '../modules/memberships/entities/admin-permission.entity.js';
import { Membership } from '../modules/memberships/entities/membership.entity.js';
import { Notification } from '../modules/notifications/entities/notification.entity.js';
import { EventRegistration } from '../modules/registrations/entities/event-registration.entity.js';
import { User } from '../modules/users/entities/user.entity.js';

/**
 * Uygulamanın bütün entity'leri. Yeni entity eklenince buraya da yazılır;
 * hem uygulama hem migration komutları bu listeyi kullanır.
 */
export const entities = [
  User,
  PasswordResetToken,
  EmailVerificationToken,
  Community,
  Membership,
  AdminPermission,
  Announcement,
  Event,
  EventRegistration,
  Notification,
];
