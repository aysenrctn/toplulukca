import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { EnvironmentVariables } from '../config/env.validation.js';
import { Community } from '../modules/communities/entities/community.entity.js';
import { AdminPermission } from '../modules/memberships/entities/admin-permission.entity.js';
import { Membership } from '../modules/memberships/entities/membership.entity.js';
import { User } from '../modules/users/entities/user.entity.js';
import { CommunityAccessService } from './guards/community-access.service.js';
import { CommunityAdminGuard } from './guards/community-admin.guard.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from './guards/optional-jwt-auth.guard.js';
import { PlatformAdminGuard } from './guards/platform-admin.guard.js';
import { RateLimitGuard } from './rate-limit/rate-limit.guard.js';
import { RateLimitStore } from './rate-limit/rate-limit.store.js';
import { OriginCheckGuard } from './security/origin-check.guard.js';
import { SESSION_TTL_SECONDS } from './session/session.constants.js';
import { SessionService } from './session/session.service.js';

/**
 * Herkesin kullandığı parçalar (plan 7.1). Global olduğu için modüller bunu içe aktarmadan
 * guard'ları kullanabilir: `@UseGuards(JwtAuthGuard)`.
 */
@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([User, Community, Membership, AdminPermission]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: { algorithm: 'HS256', expiresIn: SESSION_TTL_SECONDS },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
  ],
  providers: [
    // Bütün uçlara uygulanan guard'lar, bu sırayla: önce CSRF, sonra istek sınırı.
    { provide: APP_GUARD, useClass: OriginCheckGuard },
    { provide: APP_GUARD, useClass: RateLimitGuard },
    RateLimitStore,
    SessionService,
    CommunityAccessService,
    JwtAuthGuard,
    OptionalJwtAuthGuard,
    PlatformAdminGuard,
    CommunityAdminGuard,
  ],
  exports: [
    SessionService,
    CommunityAccessService,
    JwtAuthGuard,
    OptionalJwtAuthGuard,
    PlatformAdminGuard,
    CommunityAdminGuard,
  ],
})
export class CommonModule {}
