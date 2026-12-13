import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { NoControlChars } from '../../../common/validation/text.js';
import {
  APPLICATION_QUESTION_MAX_LENGTH,
  MAX_APPLICATION_QUESTIONS,
} from '../application-question.js';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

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
 * Şimdilik yalnızca başvuru soruları düzenlenebilir; sayfa bilgileri (tanıtım, şehir,
 * kategori) şehir ve kategori listeleri (`/meta`, plan 7.11) eklenince bu DTO'ya girer.
 * Ad ve adres (slug) burada hiç yer almaz: onları yalnızca platform yöneticisi değiştirir.
 */
export class UpdateCommunityDto {
  /** Gönderilen liste, soruların tamamının yerine geçer; boş liste soruları kaldırır. */
  @ValidateIf(
    (dto: UpdateCommunityDto) => dto.applicationQuestions !== undefined,
  )
  @IsArray({ message: 'Başvuru soruları liste olmalı.' })
  @ArrayMaxSize(MAX_APPLICATION_QUESTIONS, {
    message: `En fazla ${MAX_APPLICATION_QUESTIONS} başvuru sorusu olabilir.`,
  })
  @ValidateNested({ each: true })
  @Type(() => ApplicationQuestionDto)
  applicationQuestions?: ApplicationQuestionDto[];
}
