import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { Paginated } from '../../common/utils/paginate.js';
import type { User } from '../users/entities/user.entity.js';
import type {
  NotificationResponse,
  UnreadCountResponse,
} from './dto/notification-responses.dto.js';
import { NotificationsService } from './notifications.service.js';

/** Oturumdaki kullanıcının bildirimleri (plan 7.9). Kullanıcı yalnızca kendi bildirimlerini görür. */
@Controller('me/notifications')
@UseGuards(JwtAuthGuard)
export class MeNotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(
    @CurrentUser() user: User,
    @Query() query: PaginationQueryDto,
  ): Promise<Paginated<NotificationResponse>> {
    return this.notifications.findMine(user.id, query);
  }

  @Get('unread-count')
  async unreadCount(@CurrentUser() user: User): Promise<UnreadCountResponse> {
    return { count: await this.notifications.unreadCount(user.id) };
  }

  // "read-all", ":id/read" ile karışmasın diye önce tanımlanır.
  @Post('read-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  markAllRead(@CurrentUser() user: User): Promise<void> {
    return this.notifications.markAllRead(user.id);
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  markRead(@CurrentUser() user: User, @Param('id') id: string): Promise<void> {
    return this.notifications.markRead(user.id, id);
  }
}
