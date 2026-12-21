import { applyDecorators } from '@nestjs/common';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDate,
  IsIn,
  IsInt,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateBy,
  ValidateNested,
} from 'class-validator';
import {
  NoControlChars,
  NoControlCharsMultiline,
} from '../../../common/validation/text.js';
import {
  EventLocationType,
  EventRegistrationRule,
} from '../entities/event.entity.js';
import {
  EVENT_PROGRAM_MAX_STEPS,
  EVENT_PROGRAM_TEXT_MAX_LENGTH,
} from '../event-program.js';

export const EVENT_TITLE_MAX_LENGTH = 150;
export const EVENT_DESCRIPTION_MAX_LENGTH = 5000;
export const EVENT_BRING_MAX_LENGTH = 200;
export const EVENT_LOCATION_MAX_LENGTH = 300;
export const EVENT_URL_MAX_LENGTH = 500;
export const EVENT_CANCEL_REASON_MAX_LENGTH = 500;
export const EVENT_CAPACITY_MAX = 100_000;

export const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** Boş metin "yok" sayılır: `""` gönderilen yer ya da bağlantı `null` olur. */
export const emptyToNull = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || null : value;

/**
 * Tarih alanı: ISO 8601 metni Date'e çevrilir. Tarihin anlamlı olup olmadığı
 * (bitiş başlangıçtan sonra mı, gelecekte mi) serviste `INVALID_DATE_RANGE` ile denetlenir.
 */
export const IsEventDate = (label: string): PropertyDecorator =>
  applyDecorators(
    Type(() => Date),
    IsDate({ message: `${label} geçerli bir tarih olmalı.` }),
  );

export const IsEventTitle = (): PropertyDecorator =>
  applyDecorators(
    Transform(trim),
    IsString({ message: 'Başlık metin olmalı.' }),
    NoControlChars('Başlık'),
    MinLength(1, { message: 'Etkinliğin başlığını yaz.' }),
    MaxLength(EVENT_TITLE_MAX_LENGTH, {
      message: `Başlık en fazla ${EVENT_TITLE_MAX_LENGTH} karakter olabilir.`,
    }),
  );

export const IsEventDescription = (): PropertyDecorator =>
  applyDecorators(
    Transform(trim),
    IsString({ message: 'Açıklama metin olmalı.' }),
    NoControlCharsMultiline('Açıklama'),
    MinLength(1, { message: 'Etkinliğin açıklamasını yaz.' }),
    MaxLength(EVENT_DESCRIPTION_MAX_LENGTH, {
      message: `Açıklama en fazla ${EVENT_DESCRIPTION_MAX_LENGTH} karakter olabilir.`,
    }),
  );

/** "Yanına alman gerekenler": tek satır, boş metin `null`. */
export const IsEventBring = (): PropertyDecorator =>
  applyDecorators(
    Transform(emptyToNull),
    IsString({ message: 'Yanına alınacaklar metin olmalı.' }),
    NoControlChars('Yanına alınacaklar'),
    MaxLength(EVENT_BRING_MAX_LENGTH, {
      message: `Yanına alınacaklar en fazla ${EVENT_BRING_MAX_LENGTH} karakter olabilir.`,
    }),
  );

export class EventProgramStepDto {
  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/, {
    message: 'Program saati SS:DD biçiminde olmalı (ör. 09:30).',
  })
  time: string;

  @Transform(trim)
  @IsString({ message: 'Program adımı metin olmalı.' })
  @NoControlChars('Program adımı')
  @MinLength(1, { message: 'Program adımında ne olacağını yaz.' })
  @MaxLength(EVENT_PROGRAM_TEXT_MAX_LENGTH, {
    message: `Program adımı en fazla ${EVENT_PROGRAM_TEXT_MAX_LENGTH} karakter olabilir.`,
  })
  text: string;
}

/** Her adım bir öncekinden sonra başlar; eşit saat de reddedilir. `HH:MM` metin olarak sıralanır. */
const HasAscendingTimes = (): PropertyDecorator =>
  ValidateBy({
    name: 'hasAscendingTimes',
    validator: {
      validate: (value: unknown): boolean =>
        Array.isArray(value) &&
        value.every(
          (step: EventProgramStepDto | null, i) =>
            i === 0 ||
            String(step?.time) >
              String((value[i - 1] as EventProgramStepDto | null)?.time),
        ),
      defaultMessage: () =>
        'Program saatleri artan sırada olmalı; aynı saat iki kez yazılamaz.',
    },
  });

/** Boş liste "program yok" sayılır (`null`). */
export const IsEventProgram = (): PropertyDecorator =>
  applyDecorators(
    Type(() => EventProgramStepDto),
    Transform(({ value }: { value: unknown }): unknown =>
      Array.isArray(value) && value.length === 0 ? null : value,
    ),
    IsArray({ message: 'Program liste olmalı.' }),
    ArrayMaxSize(EVENT_PROGRAM_MAX_STEPS, {
      message: `Program en fazla ${EVENT_PROGRAM_MAX_STEPS} adım olabilir.`,
    }),
    ValidateNested({
      each: true,
      message: 'Program adımları saat ve metin içermeli.',
    }),
    HasAscendingTimes(),
  );

export const IsEventLocationType = (): PropertyDecorator =>
  IsIn(Object.values(EventLocationType), {
    message: 'Etkinlik yüz yüze (IN_PERSON) ya da çevrim içi (ONLINE) olmalı.',
  });

export const IsEventRegistrationRule = (): PropertyDecorator =>
  IsIn(Object.values(EventRegistrationRule), {
    message: 'Kayıt kuralı OPEN ya da MEMBERS_ONLY olmalı.',
  });

/** Yüz yüze etkinliğin yeri. Tür ile uyumu serviste denetlenir. */
export const IsEventLocationText = (): PropertyDecorator =>
  applyDecorators(
    Transform(emptyToNull),
    IsString({ message: 'Yer metin olmalı.' }),
    NoControlChars('Yer'),
    MaxLength(EVENT_LOCATION_MAX_LENGTH, {
      message: `Yer en fazla ${EVENT_LOCATION_MAX_LENGTH} karakter olabilir.`,
    }),
  );

/** Çevrim içi etkinliğin bağlantısı: yalnızca https. */
export const IsEventOnlineUrl = (): PropertyDecorator =>
  applyDecorators(
    Transform(emptyToNull),
    IsString({ message: 'Bağlantı metin olmalı.' }),
    MaxLength(EVENT_URL_MAX_LENGTH, {
      message: `Bağlantı en fazla ${EVENT_URL_MAX_LENGTH} karakter olabilir.`,
    }),
    IsUrl(
      { protocols: ['https'], require_protocol: true },
      { message: 'Bağlantı https:// ile başlayan geçerli bir adres olmalı.' },
    ),
  );

/** Boş (`null`) = sınırsız. */
export const IsEventCapacity = (): PropertyDecorator =>
  applyDecorators(
    IsInt({ message: 'Kontenjan tam sayı olmalı.' }),
    Min(1, { message: 'Kontenjan en az 1 olmalı.' }),
    Max(EVENT_CAPACITY_MAX, {
      message: `Kontenjan en fazla ${EVENT_CAPACITY_MAX} olabilir.`,
    }),
  );
