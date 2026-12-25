import type { Type } from '@nestjs/common';
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { MetadataScanner, type ModulesContainer } from '@nestjs/core';
import { COMMUNITY_PERMISSIONS_KEY } from '../decorators/require-community-permission.decorator.js';
import { CommunityAdminGuard } from './community-admin.guard.js';

export interface ManageRouteProblem {
  controller: string;
  /** Sorun controller'ın tamamındaysa `null`. */
  handler: string | null;
  problem: 'GUARD_MISSING' | 'PERMISSION_UNDECLARED';
}

export interface ManageRouteAudit {
  /** Denetlenen yönetim ucu sayısı; denetimin boşa dönmediğini görmek için. */
  checked: number;
  problems: ManageRouteProblem[];
}

/**
 * Uygulamadaki bütün yönetim uçlarını tarar (plan 3.2):
 * - Yolu `manage/` ile başlayan her controller `CommunityAdminGuard` taşımalı.
 * - Bu guard'ı kullanan her uç `@RequireCommunityPermission(...)`,
 *   `@RequireAnyCommunityPermission(...)` ya da `@AnyCommunityAdmin()` ile izin
 *   bildirmeli.
 *
 * Guard, izin bildirmeyen ucu zaten çalıştırmaz; ama bunu ancak o uca istek gelince
 * söyler. Bu tarama aynı hatayı, o uç için test yazılmamış olsa da testte yakalar.
 */
export function auditManageRoutes(modules: ModulesContainer): ManageRouteAudit {
  const scanner = new MetadataScanner();
  const audit: ManageRouteAudit = { checked: 0, problems: [] };

  for (const module of modules.values()) {
    for (const wrapper of module.controllers.values()) {
      const controller = wrapper.metatype as Type | null;
      if (!controller) continue;

      const isManageRoute = pathsOf(controller).some(
        (path) => path === 'manage' || path.startsWith('manage/'),
      );
      const guardedByClass = guardsOf(controller).includes(CommunityAdminGuard);
      if (isManageRoute && !guardedByClass) {
        audit.problems.push({
          controller: controller.name,
          handler: null,
          problem: 'GUARD_MISSING',
        });
        continue;
      }

      const prototype = controller.prototype as Record<string, object>;
      for (const name of scanner.getAllMethodNames(prototype)) {
        const handler = prototype[name];
        if (Reflect.getMetadata(PATH_METADATA, handler) === undefined) continue;
        const guarded =
          guardedByClass || guardsOf(handler).includes(CommunityAdminGuard);
        if (!guarded) continue;

        audit.checked += 1;
        const declared: unknown =
          Reflect.getMetadata(COMMUNITY_PERMISSIONS_KEY, handler) ??
          Reflect.getMetadata(COMMUNITY_PERMISSIONS_KEY, controller);
        if (declared === undefined) {
          audit.problems.push({
            controller: controller.name,
            handler: name,
            problem: 'PERMISSION_UNDECLARED',
          });
        }
      }
    }
  }
  return audit;
}

function guardsOf(target: object): unknown[] {
  return (Reflect.getMetadata(GUARDS_METADATA, target) as unknown[]) ?? [];
}

function pathsOf(controller: Type): string[] {
  const path: unknown = Reflect.getMetadata(PATH_METADATA, controller);
  const paths = Array.isArray(path) ? path : [path];
  return paths
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.replace(/^\/+/, ''));
}
