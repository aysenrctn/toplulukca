import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  NoControlChars,
  NoControlCharsMultiline,
} from '../../../common/validation/text.js';
import {
  CATEGORY_KEYS,
  type CategoryKey,
  CITIES,
  type City,
} from '../../meta/meta.constants.js';
import {
  APPLICATION_QUESTION_MAX_LENGTH,
  MAX_APPLICATION_QUESTIONS,
} from '../application-question.js';
import { BRAND_COLORS, type BrandColor } from '../brand-colors.js';

export const SHORT_DESCRIPTION_MAX_LENGTH = 160;
export const DESCRIPTION_MAX_LENGTH = 3000;
/** "Kimler için / Katılım koşulu / Sıklık" satırlarının her biri. */
export const COMMUNITY_DETAIL_MAX_LENGTH = 120;

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** İsteğe bağlı satırlarda boş metin, satırı siler (`null`). */
const trimToNull = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || null : value;

/**
 * Gönderilmeyen alan atlanır, ama `null` doğrulamadan geçmez: bu alanlar boşaltılamaz.
 * (`@IsOptional()` `null` değerini de kabul ederdi.)
 */
const SkipIfNotSent = (field: keyof UpdateCommunityDto): PropertyDecorator =>
  ValidateIf((dto: UpdateCommunityDto) => dto[field] !== undefined);

export class ApplicationQuestionDto {
  /** Var olan bir soruyu düzenlerken gönderilir; yeni soruda gönderilmez. */
  @IsOptional()
  @IsUUID(undefined, { message: 'Soru kimliği geçersiz.' })
  id?: string;

  @Transform(trim)
  @IsString({ message: 'Soru metin olmalı.' })
  @NoControlChars('Soru')
  @MinLength(1, { message: 'Soru boş olamaz.' })
  @MaxLength(APPLICATION_QUESTION_MAX_LENGTH, {
    message: `Soru en fazla ${APPLICATION_QUESTION_MAX_LENGTH} karakter olabilir.`,
  })
  text: string;
}

/**
 * `PATCH /manage/:communitySlug/community`: yalnızca gönderilen alanlar değişir.
 * Ad ve adres (slug) burada hiç yer almaz: onları yalnızca platform yöneticisi değiştirir.
 * Kapak görseli de yoktur; yükleme yöntemi açık karardır (plan 13, #9).
 */
export class UpdateCommunityDto {
  /** Listelerde görünen tek cümlelik tanıtım. */
  @SkipIfNotSent('shortDescription')
  @Transform(trim)
  @IsString({ message: 'Kısa tanıtım metin olmalı.' })
  @NoControlChars('Kısa tanıtım')
  @MinLength(1, { message: 'Kısa tanıtım boş olamaz.' })
  @MaxLength(SHORT_DESCRIPTION_MAX_LENGTH, {
    message: `Kısa tanıtım en fazla ${SHORT_DESCRIPTION_MAX_LENGTH} karakter olabilir.`,
  })
  shortDescription?: string;

  /** Topluluk sayfasındaki uzun tanıtım; birden çok paragraf olabilir. */
  @SkipIfNotSent('description')
  @Transform(trim)
  @IsString({ message: 'Tanıtım metin olmalı.' })
  @NoControlCharsMultiline('Tanıtım')
  @MinLength(1, { message: 'Tanıtım boş olamaz.' })
  @MaxLength(DESCRIPTION_MAX_LENGTH, {
    message: `Tanıtım en fazla ${DESCRIPTION_MAX_LENGTH} karakter olabilir.`,
  })
  description?: string;

  @SkipIfNotSent('city')
  @IsIn(CITIES, { message: 'Şehir listede yok.' })
  city?: City;

  @SkipIfNotSent('category')
  @IsIn(CATEGORY_KEYS, { message: 'Kategori listede yok.' })
  category?: CategoryKey;

  @SkipIfNotSent('brandColor')
  @IsIn(BRAND_COLORS, { message: 'Renk listede yok.' })
  brandColor?: BrandColor;

  /** "Kimler için"; `null` ya da boş metin satırı siler. */
  @IsOptional()
  @Transform(trimToNull)
  @IsString({ message: 'Kimler için bilgisi metin olmalı.' })
  @NoControlChars('Kimler için bilgisi')
  @MaxLength(COMMUNITY_DETAIL_MAX_LENGTH, {
    message: `Kimler için bilgisi en fazla ${COMMUNITY_DETAIL_MAX_LENGTH} karakter olabilir.`,
  })
  audience?: string | null;

  /** "Katılım koşulu"; `null` ya da boş metin satırı siler. */
  @IsOptional()
  @Transform(trimToNull)
  @IsString({ message: 'Katılım koşulu metin olmalı.' })
  @NoControlChars('Katılım koşulu')
  @MaxLength(COMMUNITY_DETAIL_MAX_LENGTH, {
    message: `Katılım koşulu en fazla ${COMMUNITY_DETAIL_MAX_LENGTH} karakter olabilir.`,
  })
  joinCondition?: string | null;

  /** "Sıklık"; `null` ya da boş metin satırı siler. */
  @IsOptional()
  @Transform(trimToNull)
  @IsString({ message: 'Buluşma sıklığı metin olmalı.' })
  @NoControlChars('Buluşma sıklığı')
  @MaxLength(COMMUNITY_DETAIL_MAX_LENGTH, {
    message: `Buluşma sıklığı en fazla ${COMMUNITY_DETAIL_MAX_LENGTH} karakter olabilir.`,
  })
  meetingFrequency?: string | null;

  /** Gönderilen liste, soruların tamamının yerine geçer; boş liste soruları kaldırır. */
  @SkipIfNotSent('applicationQuestions')
  @IsArray({ message: 'Başvuru soruları liste olmalı.' })
  @ArrayMaxSize(MAX_APPLICATION_QUESTIONS, {
    message: `En fazla ${MAX_APPLICATION_QUESTIONS} başvuru sorusu olabilir.`,
  })
  @ValidateNested({ each: true })
  @Type(() => ApplicationQuestionDto)
  applicationQuestions?: ApplicationQuestionDto[];
}
