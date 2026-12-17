import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  NoControlChars,
  NoControlCharsMultiline,
} from '../../../common/validation/text.js';
import { normalizeEmail } from '../../auth/dto/register.dto.js';
import {
  BRAND_COLORS,
  type BrandColor,
} from '../../communities/brand-colors.js';
import {
  DESCRIPTION_MAX_LENGTH,
  SHORT_DESCRIPTION_MAX_LENGTH,
} from '../../communities/dto/update-community.dto.js';
import {
  CATEGORY_KEYS,
  type CategoryKey,
  CITIES,
  type City,
} from '../../meta/meta.constants.js';
import {
  IsCommunityName,
  IsCommunitySlug,
  trim,
} from './platform-community-fields.js';

/**
 * `POST /platform/communities` (plan 7.10): topluluk ve ilk yöneticisi.
 * Sayfanın geri kalanını (uzun tanıtım, sorular, katılım koşulu) ilk yönetici
 * kendi panelinden tamamlar.
 */
export class CreatePlatformCommunityDto {
  @IsCommunityName()
  name: string;

  @IsCommunitySlug()
  slug: string;

  /** Listelerde görünen tek cümlelik tanıtım. */
  @Transform(trim)
  @IsString({ message: 'Kısa tanıtım metin olmalı.' })
  @NoControlChars('Kısa tanıtım')
  @MinLength(1, { message: 'Kısa tanıtım boş olamaz.' })
  @MaxLength(SHORT_DESCRIPTION_MAX_LENGTH, {
    message: `Kısa tanıtım en fazla ${SHORT_DESCRIPTION_MAX_LENGTH} karakter olabilir.`,
  })
  shortDescription: string;

  /** Uzun tanıtım; gönderilmezse kısa tanıtımla başlar. */
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'Tanıtım metin olmalı.' })
  @NoControlCharsMultiline('Tanıtım')
  @MaxLength(DESCRIPTION_MAX_LENGTH, {
    message: `Tanıtım en fazla ${DESCRIPTION_MAX_LENGTH} karakter olabilir.`,
  })
  description?: string;

  @IsIn(CITIES, { message: 'Şehir listede yok.' })
  city: City;

  @IsIn(CATEGORY_KEYS, { message: 'Kategori listede yok.' })
  category: CategoryKey;

  /** Seçilmezse sunucu listeden birini atar (plan 5.3). */
  @IsOptional()
  @IsIn(BRAND_COLORS, { message: 'Renk listede yok.' })
  brandColor?: BrandColor;

  /** İlk yöneticinin e-postası; kayıtlı ve adresi doğrulanmış bir hesap olmalı. */
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'Geçerli bir e-posta adresi gir.' })
  @MaxLength(254, { message: 'E-posta adresi çok uzun.' })
  adminEmail: string;
}
