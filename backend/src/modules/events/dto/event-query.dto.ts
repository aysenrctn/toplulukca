import { Transform, Type } from 'class-transformer';
import {
  IsDate,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE,
  PaginationQueryDto,
} from '../../../common/dto/pagination-query.dto.js';
import { NoControlChars } from '../../../common/validation/text.js';
import { CITIES, type City } from '../../meta/meta.constants.js';

/** Ajanda kipinde (from/to) bir sayfada en fazla bu kadar etkinlik (plan 7.7). */
export const AGENDA_MAX_PAGE_SIZE = 100;

const emptyToUndefined = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || undefined : value;

/**
 * `GET /events?q=&city=&from=&to=&page=` (plan 7.7). `from` ve `to` birlikte verilirse
 * ajanda kipi; ikisi de yoksa keşif. Yalnızca biri verilirse ya da aralık hatalıysa
 * `400 INVALID_DATE_RANGE` (serviste). `limit` keşifte en fazla 50, ajandada 100'dür.
 */
export class EventListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Sayfa numarası tam sayı olmalı.' })
  @Min(1, { message: 'Sayfa numarası en az 1 olmalı.' })
  @Max(MAX_PAGE, { message: `Sayfa numarası en fazla ${MAX_PAGE} olabilir.` })
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Sayfa boyutu tam sayı olmalı.' })
  @Min(1, { message: 'Sayfa boyutu en az 1 olmalı.' })
  @Max(AGENDA_MAX_PAGE_SIZE, {
    message: `Sayfa boyutu en fazla ${AGENDA_MAX_PAGE_SIZE} olabilir.`,
  })
  limit: number = DEFAULT_PAGE_SIZE;

  /** Etkinlik başlığında aranır; büyük/küçük harf ve Türkçe karakter fark etmez. */
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString({ message: 'Arama metni geçersiz.' })
  @NoControlChars('Arama metni')
  @MaxLength(100, { message: 'Arama metni en fazla 100 karakter olabilir.' })
  q?: string;

  /** Topluluğun şehri, `/meta` listesindeki yazımıyla. */
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsIn(CITIES, { message: 'Şehir listede yok.' })
  city?: City;

  @IsOptional()
  @Transform(emptyToUndefined)
  @Type(() => Date)
  @IsDate({ message: 'Başlangıç zamanı geçerli bir tarih olmalı.' })
  from?: Date;

  @IsOptional()
  @Transform(emptyToUndefined)
  @Type(() => Date)
  @IsDate({ message: 'Bitiş zamanı geçerli bir tarih olmalı.' })
  to?: Date;
}

/** `GET /communities/:slug/events?when=upcoming|past` (plan 7.7). */
export class CommunityEventsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(['upcoming', 'past'], { message: 'when upcoming ya da past olmalı.' })
  when: 'upcoming' | 'past' = 'upcoming';
}
