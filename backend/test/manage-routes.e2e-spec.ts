import { Controller, Get, UseGuards } from '@nestjs/common';
import { ModulesContainer } from '@nestjs/core';
import {
  AnyCommunityAdmin,
  RequireCommunityPermission,
} from '../src/common/decorators/require-community-permission.decorator.js';
import { CommunityAdminGuard } from '../src/common/guards/community-admin.guard.js';
import { auditManageRoutes } from '../src/common/guards/manage-route-audit.js';
import { CommunityPermission } from '../src/modules/memberships/community-permission.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

@Controller('manage/:communitySlug/declared-probe')
@UseGuards(CommunityAdminGuard)
class DeclaredProbeController {
  @Get()
  @RequireCommunityPermission(CommunityPermission.Events)
  withPermission() {
    return {};
  }

  @Get('open')
  @AnyCommunityAdmin()
  open() {
    return {};
  }

  @Get('forgotten')
  forgotten() {
    return {};
  }

  // Uç olmayan yardımcı metot denetime girmez.
  helper() {
    return {};
  }
}

// Yönetim yolunda ama guard'sız: en ağır hata, uç herkese açık kalır.
@Controller('manage/:communitySlug/unguarded-probe')
class UnguardedProbeController {
  @Get()
  list() {
    return {};
  }
}

// Guard'ı controller yerine uca koyan kullanım da denetlenir.
@Controller('other-probe')
class HandlerGuardProbeController {
  @Get(':communitySlug')
  @UseGuards(CommunityAdminGuard)
  forgotten() {
    return {};
  }

  @Get()
  public() {
    return {};
  }
}

describe('Yönetim uçlarının izin denetimi', () => {
  let testApp: TestApp;

  afterEach(async () => {
    await testApp.app.close();
  });

  it('uygulamadaki her yönetim ucu guard taşıyor ve izin bildiriyor', async () => {
    testApp = await createTestApp();

    const audit = auditManageRoutes(testApp.app.get(ModulesContainer));

    expect(audit.problems).toEqual([]);
    // Özet, topluluk bilgisi, başvurular, üyeler: tarama gerçekten uçları buluyor.
    expect(audit.checked).toBeGreaterThanOrEqual(4);
  });

  it("izin bildirmeyen ucu ve guard taşımayan yönetim controller'ını yakalar", async () => {
    testApp = await createTestApp({
      controllers: [
        DeclaredProbeController,
        UnguardedProbeController,
        HandlerGuardProbeController,
      ],
    });

    const { problems } = auditManageRoutes(testApp.app.get(ModulesContainer));

    expect(problems).toHaveLength(3);
    expect(problems).toEqual(
      expect.arrayContaining([
        {
          controller: 'DeclaredProbeController',
          handler: 'forgotten',
          problem: 'PERMISSION_UNDECLARED',
        },
        {
          controller: 'UnguardedProbeController',
          handler: null,
          problem: 'GUARD_MISSING',
        },
        {
          controller: 'HandlerGuardProbeController',
          handler: 'forgotten',
          problem: 'PERMISSION_UNDECLARED',
        },
      ]),
    );
  });
});
