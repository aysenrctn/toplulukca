import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import { NoControlChars } from '../../../common/validation/text.js';

/** Boş bırakılan süzgeç (`?q=`) hiç gönderilmemiş sayılır. */
const emptyToUndefined = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || undefined : value;

/** Adresteki `true` / `false` metnini boolean'a çevirir; başka değer doğrulamadan geçmez. */
const toBoolean = ({ value }: { value: unknown }): unknown => {
  if (value === '') return undefined;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
};

/** `GET /platform/communities?q=&isActive=&page=` (plan 7.10) */
export class PlatformCommunityListQueryDto extends PaginationQueryDto {
  /** Ad, şehir, kategori ve adreste (slug) aranır. */
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString({ message: 'Arama metni geçersiz.' })
  @NoControlChars('Arama metni')
  @MaxLength(100, { message: 'Arama metni en fazla 100 karakter olabilir.' })
  q?: string;

  /** Gönderilmezse aktif ve pasif topluluklar birlikte döner. */
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean({ message: 'Aktiflik süzgeci true ya da false olmalı.' })
  isActive?: boolean;
}
