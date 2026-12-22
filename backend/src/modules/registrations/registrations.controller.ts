import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { Paginated } from '../../common/utils/paginate.js';
import type { EventResponse } from '../events/dto/event-responses.dto.js';
import { EventsService } from '../events/events.service.js';
import type { User } from '../users/entities/user.entity.js';
import { MyRegistrationsQueryDto } from './dto/registration-query.dto.js';
import type { MyRegistrationResponse } from './dto/registration-responses.dto.js';
import { RegistrationsService } from './registrations.service.js';

/**
 * Kullanıcının etkinlik kaydı (plan 7.8). Kimin kayıt olduğu yalnızca oturumdan gelir;
 * yolda ya da gövdede kullanıcı kimliği yoktur.
 */
@Controller('events/:slug/registrations')
@UseGuards(JwtAuthGuard)
export class RegistrationsController {
  constructor(
    private readonly registrations: RegistrationsService,
    private readonly events: EventsService,
  ) {}

  /**
   * Kayıt olur. Yanıt etkinlik sayfasının güncel hâlidir: kalan yer, kayıt durumu ve artık
   * görebildiği yer ile çevrim içi bağlantı ikinci bir istek gerekmeden gelir.
   */
  @Post()
  async register(
    @CurrentUser() user: User,
    @Param('slug') slug: string,
  ): Promise<EventResponse> {
    await this.registrations.register(user, slug);
    return this.events.findOne(slug, user);
  }

  /** Kaydını iptal eder. */
  @Delete('mine')
  @HttpCode(HttpStatus.NO_CONTENT)
  async cancel(
    @CurrentUser() user: User,
    @Param('slug') slug: string,
  ): Promise<void> {
    await this.registrations.cancelMine(user.id, slug);
  }
}

/** "Hesabım" sayfası: oturumdaki kullanıcının kayıtları. */
@Controller('me/registrations')
@UseGuards(JwtAuthGuard)
export class MeRegistrationsController {
  constructor(private readonly registrations: RegistrationsService) {}

  @Get()
  list(
    @CurrentUser() user: User,
    @Query() query: MyRegistrationsQueryDto,
  ): Promise<Paginated<MyRegistrationResponse>> {
    return this.registrations.findMine(user.id, query);
  }
}
