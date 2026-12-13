import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { AdminPermission } from '../memberships/entities/admin-permission.entity.js';
import { Membership } from '../memberships/entities/membership.entity.js';
import { User } from './entities/user.entity.js';
import { MeController } from './me.controller.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Membership, AdminPermission]),
    AuthModule,
  ],
  controllers: [MeController],
  providers: [UsersService],
})
export class UsersModule {}
