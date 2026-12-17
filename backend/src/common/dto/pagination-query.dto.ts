import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 50;
/**
 * Üst sınır olmasaydı `?page=99999999999999999999` veritabanının sayı sınırını aşar ve
 * 500 hatasına dönerdi.
 */
export const MAX_PAGE = 10_000;

/**
 * Liste endpoint'lerinin ortak sorgu parametreleri (plan 6): `?page=1&limit=20`.
 * Kendi filtreleri olan listeler bu sınıfı genişletir:
 *
 *   export class CommunityListQueryDto extends PaginationQueryDto { ... }
 */
export class PaginationQueryDto {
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
  @Max(MAX_PAGE_SIZE, {
    message: `Sayfa boyutu en fazla ${MAX_PAGE_SIZE} olabilir.`,
  })
  limit: number = DEFAULT_PAGE_SIZE;
}
