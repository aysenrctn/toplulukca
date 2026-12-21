import { InitialSchema1796991766504 } from './1796991766504-InitialSchema.js';
import { AddAdminPermissions1797170377421 } from './1797170377421-AddAdminPermissions.js';
import { AddApplicationQuestions1797170981459 } from './1797170981459-AddApplicationQuestions.js';
import { AddAdminPermissionsChangedNotification1797290074712 } from './1797290074712-AddAdminPermissionsChangedNotification.js';
import { RequireEventCancelledAt1797600000000 } from './1797600000000-RequireEventCancelledAt.js';
import { AddEventProgram1797700000000 } from './1797700000000-AddEventProgram.js';

/**
 * Çalıştırılacak migration'ların listesi, eski olandan yeniye.
 * `npm run migration:generate` ile yeni dosya üretilince sınıfı buraya eklenir.
 */
export const migrations = [
  InitialSchema1796991766504,
  AddAdminPermissions1797170377421,
  AddApplicationQuestions1797170981459,
  AddAdminPermissionsChangedNotification1797290074712,
  RequireEventCancelledAt1797600000000,
  AddEventProgram1797700000000,
];
