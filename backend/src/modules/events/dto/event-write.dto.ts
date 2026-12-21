import { Transform } from 'class-transformer';
import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { NoControlCharsMultiline } from '../../../common/validation/text.js';
import {
  EventLocationType,
  EventRegistrationRule,
  EventStatus,
} from '../entities/event.entity.js';
import {
  EVENT_CANCEL_REASON_MAX_LENGTH,
  EventProgramStepDto,
  IsEventBring,
  IsEventCapacity,
  IsEventDate,
  IsEventDescription,
  IsEventLocationText,
  IsEventLocationType,
  IsEventOnlineUrl,
  IsEventProgram,
  IsEventRegistrationRule,
  IsEventTitle,
  trim,
} from './event-fields.js';

/** Alan gönderilmediyse atlanır; `null` ise "boş" demektir (yalnızca boş olabilen alanlarda). */
const SkipIfNotSent = (): PropertyDecorator =>
  ValidateIf((_dto, value) => value !== undefined);
/** `null` da gönderilmemiş gibi geçer: alanı boşaltmak için kullanılır. */
const SkipIfEmpty = (): PropertyDecorator =>
  ValidateIf((_dto, value) => value !== undefined && value !== null);

/**
 * `POST /manage/:communitySlug/events` (plan 7.7). Yer ile tür uyumu ve tarih kuralları
 * (`INVALID_DATE_RANGE`) serviste denetlenir; DTO yalnızca biçime bakar.
 */
export class CreateEventDto {
  @IsEventTitle()
  title: string;

  @IsEventDescription()
  description: string;

  /** "Yanına alman gerekenler". */
  @IsOptional()
  @SkipIfEmpty()
  @IsEventBring()
  bring?: string | null;

  @IsOptional()
  @SkipIfEmpty()
  @IsEventProgram()
  program?: EventProgramStepDto[] | null;

  @IsEventDate('Başlangıç')
  startsAt: Date;

  @IsEventDate('Bitiş')
  endsAt: Date;

  @IsEventLocationType()
  locationType: EventLocationType;

  @IsOptional()
  @SkipIfEmpty()
  @IsEventLocationText()
  locationText?: string | null;

  @IsOptional()
  @SkipIfEmpty()
  @IsEventOnlineUrl()
  onlineUrl?: string | null;

  /** Boş = sınırsız. */
  @IsOptional()
  @SkipIfEmpty()
  @IsEventCapacity()
  capacity?: number | null;

  @IsOptional()
  @IsEventRegistrationRule()
  registrationRule: EventRegistrationRule = EventRegistrationRule.Open;

  @IsOptional()
  @SkipIfEmpty()
  @IsEventDate('Son kayıt tarihi')
  registrationDeadline?: Date | null;

  /** Taslak olarak kaydet (varsayılan) ya da hemen yayımla. */
  @IsOptional()
  @IsIn([EventStatus.Draft, EventStatus.Published], {
    message: 'Durum DRAFT ya da PUBLISHED olmalı.',
  })
  status: EventStatus.Draft | EventStatus.Published = EventStatus.Draft;
}

/**
 * `PATCH /manage/:communitySlug/events/:id`: yalnızca gönderilen alanlar değişir.
 * Boş olabilen alanlar (`bring`, `program`, `locationText`, `onlineUrl`, `capacity`,
 * `registrationDeadline`) `null` ile boşaltılır. Durum buradan değişmez: yayımla ve iptal ayrı uçlardır.
 */
export class UpdateEventDto {
  @SkipIfNotSent()
  @IsEventTitle()
  title?: string;

  @SkipIfNotSent()
  @IsEventDescription()
  description?: string;

  @SkipIfEmpty()
  @IsEventBring()
  bring?: string | null;

  /** Gönderilen liste programın tamamının yerine geçer. */
  @SkipIfEmpty()
  @IsEventProgram()
  program?: EventProgramStepDto[] | null;

  @SkipIfNotSent()
  @IsEventDate('Başlangıç')
  startsAt?: Date;

  @SkipIfNotSent()
  @IsEventDate('Bitiş')
  endsAt?: Date;

  @SkipIfNotSent()
  @IsEventLocationType()
  locationType?: EventLocationType;

  @SkipIfEmpty()
  @IsEventLocationText()
  locationText?: string | null;

  @SkipIfEmpty()
  @IsEventOnlineUrl()
  onlineUrl?: string | null;

  @SkipIfEmpty()
  @IsEventCapacity()
  capacity?: number | null;

  @SkipIfNotSent()
  @IsEventRegistrationRule()
  registrationRule?: EventRegistrationRule;

  @SkipIfEmpty()
  @IsEventDate('Son kayıt tarihi')
  registrationDeadline?: Date | null;
}

/** `POST /manage/:communitySlug/events/:id/cancel`. Gerekçe etkinlik sayfasında görünür, e-postaya yazılmaz. */
export class CancelEventDto {
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'İptal gerekçesi metin olmalı.' })
  @NoControlCharsMultiline('İptal gerekçesi')
  @MaxLength(EVENT_CANCEL_REASON_MAX_LENGTH, {
    message: `İptal gerekçesi en fazla ${EVENT_CANCEL_REASON_MAX_LENGTH} karakter olabilir.`,
  })
  reason?: string;
}
