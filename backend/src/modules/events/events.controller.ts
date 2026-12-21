import { Controller, Get, Param, Query, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard.js';
import type { Paginated } from '../../common/utils/paginate.js';
import type { User } from '../users/entities/user.entity.js';
import {
  CommunityEventsQueryDto,
  EventListQueryDto,
} from './dto/event-query.dto.js';
import type {
  EventListItemResponse,
  EventResponse,
} from './dto/event-responses.dto.js';
import { EventsService } from './events.service.js';

/** Herkese açık etkinlik uçları (plan 7.7). */
@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  /** Keşif (`from`/`to` yok) ya da ajanda (`from` ve `to` birlikte). */
  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  findAll(
    @Query() query: EventListQueryDto,
    @CurrentUser() user: User | null,
  ): Promise<Paginated<EventListItemResponse>> {
    return this.events.findPage(query, user);
  }

  /** Takvime eklemek için .ics dosyası; kişiye göre değişmez. */
  @Get(':slug/calendar.ics')
  async calendar(
    @Param('slug') slug: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<string> {
    const file = await this.events.buildCalendarFile(slug);
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${file.filename}"`,
    );
    return file.body;
  }

  /** Etkinlik sayfası; oturum olmasa da `viewer` döner (plan 14.2). */
  @Get(':slug')
  @UseGuards(OptionalJwtAuthGuard)
  findOne(
    @Param('slug') slug: string,
    @CurrentUser() user: User | null,
  ): Promise<EventResponse> {
    return this.events.findOne(slug, user);
  }
}

/** `GET /communities/:slug/events?when=upcoming|past`: iptal edilenler dahil. */
@Controller('communities/:slug/events')
export class CommunityEventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  findAll(
    @Param('slug') slug: string,
    @Query() query: CommunityEventsQueryDto,
    @CurrentUser() user: User | null,
  ): Promise<Paginated<EventListItemResponse>> {
    return this.events.findCommunityEvents(slug, query, user);
  }
}
