import { type ExecutionContext, createParamDecorator } from '@nestjs/common';
import type { Request } from 'express';
import type { User } from '../../modules/users/entities/user.entity.js';

/**
 * Oturumdaki kullanıcı. Kullanıcı kimliği asla istek gövdesinden alınmaz (plan 3.3);
 * "kim başvuruyor, kim kayıt oluyor" bilgisi her zaman buradan gelir.
 * OptionalJwtAuthGuard ile kullanıldığında oturum yoksa `null` döner.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): User | null =>
    context.switchToHttp().getRequest<Request>().currentUser ?? null,
);
