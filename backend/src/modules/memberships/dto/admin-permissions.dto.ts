import { ArrayMinSize, ArrayUnique, IsArray, IsIn } from 'class-validator';
import {
  ALL_COMMUNITY_PERMISSIONS,
  type CommunityPermission,
} from '../community-permission.js';

/** Yönetici yapma ve izin verme gövdesi: `{ "permissions": ["EVENTS"] }` (plan 7.5). */
export class AdminPermissionsDto {
  @IsArray({ message: 'İzinler liste olmalı.' })
  @ArrayMinSize(1, { message: 'En az bir izin seç.' })
  @ArrayUnique({ message: 'Aynı izin birden çok kez gönderildi.' })
  @IsIn(ALL_COMMUNITY_PERMISSIONS, {
    each: true,
    message: 'İzin listede yok.',
  })
  permissions: CommunityPermission[];
}
