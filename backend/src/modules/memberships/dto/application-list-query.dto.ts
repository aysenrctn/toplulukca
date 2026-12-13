import { IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import { MembershipStatus } from '../entities/membership.entity.js';

/** Başvuru listesinde süzülebilen durumlar. Ayrılanlar (`LEFT`) başvuru değildir. */
export const APPLICATION_STATUSES = [
  MembershipStatus.Pending,
  MembershipStatus.Approved,
  MembershipStatus.Rejected,
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** `GET /manage/:communitySlug/applications?status=PENDING&page=1` */
export class ApplicationListQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(APPLICATION_STATUSES, {
    message: 'Durum PENDING, APPROVED ya da REJECTED olmalı.',
  })
  status: ApplicationStatus = MembershipStatus.Pending;
}
