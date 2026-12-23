import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import { NoControlChars } from '../../../common/validation/text.js';
import { MembershipRole } from '../entities/membership.entity.js';

/** `name`: ada göre (Türkçe alfabe). `newest`: en son katılan önce. */
export const MEMBER_SORTS = ['name', 'newest'] as const;
export type MemberSort = (typeof MEMBER_SORTS)[number];

/** Boş bırakılan süzgeç (`?q=`) hiç gönderilmemiş sayılır. */
const emptyToUndefined = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || undefined : value;

/** `GET /manage/:communitySlug/members?q=&role=&sort=&page=` (plan 7.5) */
export class MemberListQueryDto extends PaginationQueryDto {
  /** Üyenin adında aranır; büyük/küçük harf ve Türkçe karakter fark etmez. */
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString({ message: 'Arama metni geçersiz.' })
  @NoControlChars('Arama metni')
  @MaxLength(100, { message: 'Arama metni en fazla 100 karakter olabilir.' })
  q?: string;

  /** `MEMBER`: yönetici olmayanlar (ör. yönetici yapılacak üyeyi seçerken). */
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsIn(Object.values(MembershipRole), {
    message: 'Rol MEMBER ya da ADMIN olmalı.',
  })
  role?: MembershipRole;

  @IsOptional()
  @IsIn(MEMBER_SORTS, { message: 'Sıralama name ya da newest olmalı.' })
  sort: MemberSort = 'name';
}
