import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import { NoControlChars } from '../../../common/validation/text.js';
import {
  CATEGORY_KEYS,
  type CategoryKey,
  CITIES,
  type City,
} from '../../meta/meta.constants.js';

/** Boş bırakılan süzgeç (`?city=`) hiç gönderilmemiş sayılır. */
const emptyToUndefined = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || undefined : value;

/** `GET /communities?q=&city=&category=&page=` (plan 7.4) */
export class CommunityListQueryDto extends PaginationQueryDto {
  /** Ad, şehir ve kategori adında aranır; büyük/küçük harf ve Türkçe karakter fark etmez. */
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString({ message: 'Arama metni geçersiz.' })
  @NoControlChars('Arama metni')
  @MaxLength(100, { message: 'Arama metni en fazla 100 karakter olabilir.' })
  q?: string;

  /** İl adı, `/meta` listesindeki yazımıyla. */
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsIn(CITIES, { message: 'Şehir listede yok.' })
  city?: City;

  /** Kategori anahtarı (`/meta`). */
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsIn(CATEGORY_KEYS, { message: 'Kategori listede yok.' })
  category?: CategoryKey;
}
