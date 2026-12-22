import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CommonModule } from './common/common.module.js';
import {
  type EnvironmentVariables,
  validateEnv,
} from './config/env.validation.js';
import { buildDataSourceOptions } from './database/typeorm.options.js';
import { AnnouncementsModule } from './modules/announcements/announcements.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CommunitiesModule } from './modules/communities/communities.module.js';
import { EventsModule } from './modules/events/events.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { MembershipsModule } from './modules/memberships/memberships.module.js';
import { MetaModule } from './modules/meta/meta.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { PlatformModule } from './modules/platform/platform.module.js';
import { RegistrationsModule } from './modules/registrations/registrations.module.js';
import { UsersModule } from './modules/users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      validate: validateEnv,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) =>
        buildDataSourceOptions(config.get('DATABASE_URL', { infer: true })),
    }),
    CommonModule,
    // Her modül yalnızca kendi satırını ekler (plan 11.5).
    AuthModule,
    HealthModule,
    MetaModule,
    UsersModule,
    MembershipsModule,
    CommunitiesModule,
    PlatformModule,
    RegistrationsModule,
    NotificationsModule,
    EventsModule,
    AnnouncementsModule,
  ],
})
export class AppModule {}
