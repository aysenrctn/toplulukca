import { IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';

/** `GET /me/registrations?when=upcoming|past` (plan 7.8). */
export class MyRegistrationsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(['upcoming', 'past'], { message: 'when upcoming ya da past olmalı.' })
  when: 'upcoming' | 'past' = 'upcoming';
}
