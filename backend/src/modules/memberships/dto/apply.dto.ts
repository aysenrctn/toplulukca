import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  APPLICATION_ANSWER_MAX_LENGTH,
  MAX_APPLICATION_QUESTIONS,
} from '../../communities/application-question.js';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class ApplicationAnswerDto {
  @IsUUID(undefined, { message: 'Soru kimliği geçersiz.' })
  questionId: string;

  @Transform(trim)
  @IsString({ message: 'Cevap metin olmalı.' })
  // Çok satırlı olabilir: satır sonu ve sekme serbest, diğer kontrol karakterleri değil.
  @Matches(/^(?:\P{Cc}|[\n\r\t])*$/u, {
    message: 'Cevap geçersiz karakter içeriyor.',
  })
  @MinLength(1, { message: 'Bu soruyu cevaplayın.' })
  @MaxLength(APPLICATION_ANSWER_MAX_LENGTH, {
    message: `Cevap en fazla ${APPLICATION_ANSWER_MAX_LENGTH} karakter olabilir.`,
  })
  answer: string;
}

/**
 * `POST /communities/:slug/applications`. Başvuranın kimliği gövdeden değil oturumdan
 * alınır (plan 3.3); gövdede yalnızca topluluğun sorularına verilen cevaplar vardır.
 * Sorusu olmayan toplulukta `answers` boş dizidir ya da hiç gönderilmez.
 * Cevapların topluluğun sorularıyla birebir eşleştiği serviste kontrol edilir.
 */
export class ApplyDto {
  // `null` gönderilirse de doğrulamadan geçmez; yalnızca hiç gönderilmemesi serbesttir.
  @ValidateIf((dto: ApplyDto) => dto.answers !== undefined)
  @IsArray({ message: 'Cevaplar liste olmalı.' })
  @ArrayMaxSize(MAX_APPLICATION_QUESTIONS, {
    message: `En fazla ${MAX_APPLICATION_QUESTIONS} cevap gönderilebilir.`,
  })
  @ValidateNested({ each: true })
  @Type(() => ApplicationAnswerDto)
  answers: ApplicationAnswerDto[] = [];
}
