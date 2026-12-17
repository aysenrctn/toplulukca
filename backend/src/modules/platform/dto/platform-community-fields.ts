import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { SLUG_PATTERN } from '../../../common/utils/slugify.js';
import { NoControlChars } from '../../../common/validation/text.js';

export const COMMUNITY_NAME_MAX_LENGTH = 120;
export const COMMUNITY_SLUG_MAX_LENGTH = 80;

export const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** Topluluğun adı; açarken ve değiştirirken aynı kurallar geçerlidir. */
export const IsCommunityName = (): PropertyDecorator =>
  applyDecorators(
    Transform(trim),
    IsString({ message: 'Topluluk adı metin olmalı.' }),
    NoControlChars('Topluluk adı'),
    MinLength(1, { message: 'Topluluğun adını yaz.' }),
    MaxLength(COMMUNITY_NAME_MAX_LENGTH, {
      message: `Topluluk adı en fazla ${COMMUNITY_NAME_MAX_LENGTH} karakter olabilir.`,
    }),
  );

/** Topluluğun adresi (`/k/robotik`). Sunucu düzeltmez: yazılan adres neyse o kaydedilir. */
export const IsCommunitySlug = (): PropertyDecorator =>
  applyDecorators(
    Transform(trim),
    IsString({ message: 'Adres metin olmalı.' }),
    MaxLength(COMMUNITY_SLUG_MAX_LENGTH, {
      message: `Adres en fazla ${COMMUNITY_SLUG_MAX_LENGTH} karakter olabilir.`,
    }),
    Matches(SLUG_PATTERN, {
      message:
        'Adreste yalnızca küçük harf (Türkçe karaktersiz), rakam ve kelimeler arasında tek kısa çizgi olabilir.',
    }),
  );
