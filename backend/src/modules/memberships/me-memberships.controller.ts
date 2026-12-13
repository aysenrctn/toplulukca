import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { Paginated } from '../../common/utils/paginate.js';
import type { User } from '../users/entities/user.entity.js';
import type { MyMembershipResponse } from './dto/membership-responses.dto.js';
import { MembershipsService } from './memberships.service.js';

/** "Hesabım" sayfası: oturumdaki kullanıcının topluluklardaki durumu (plan 7.5). */
@Controller('me/memberships')
@UseGuards(JwtAuthGuard)
export class MeMembershipsController {
  constructor(private readonly memberships: MembershipsService) {}

  @Get()
  list(
    @CurrentUser() user: User,
    @Query() query: PaginationQueryDto,
  ): Promise<Paginated<MyMembershipResponse>> {
    return this.memberships.findMine(user.id, query);
  }
}
