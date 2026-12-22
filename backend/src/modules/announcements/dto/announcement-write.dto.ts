import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  NoControlChars,
  NoControlCharsMultiline,
} from '../../../common/validation/text.js';
import { AnnouncementVisibility } from '../entities/announcement.entity.js';

export const ANNOUNCEMENT_TITLE_MAX_LENGTH = 160;
export const ANNOUNCEMENT_CONTENT_MAX_LENGTH = 4000;

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** Gönderilmeyen alan atlanır, ama `null` doğrulamadan geçmez: hiçbir alan boşaltılamaz. */
const SkipIfNotSent = (): PropertyDecorator =>
  ValidateIf((_dto, value) => value !== undefined);

const IsAnnouncementTitle = (): PropertyDecorator =>
  applyDecorators(
    Transform(trim),
    IsString({ message: 'Başlık metin olmalı.' }),
    NoControlChars('Başlık'),
    MinLength(1, { message: 'Duyurunun başlığını yaz.' }),
    MaxLength(ANNOUNCEMENT_TITLE_MAX_LENGTH, {
      message: `Başlık en fazla ${ANNOUNCEMENT_TITLE_MAX_LENGTH} karakter olabilir.`,
    }),
  );

const IsAnnouncementContent = (): PropertyDecorator =>
  applyDecorators(
    Transform(trim),
    IsString({ message: 'Duyuru metni metin olmalı.' }),
    NoControlCharsMultiline('Duyuru metni'),
    MinLength(1, { message: 'Duyurunun metnini yaz.' }),
    MaxLength(ANNOUNCEMENT_CONTENT_MAX_LENGTH, {
      message: `Duyuru metni en fazla ${ANNOUNCEMENT_CONTENT_MAX_LENGTH} karakter olabilir.`,
    }),
  );

const IsAnnouncementVisibility = (): PropertyDecorator =>
  IsIn(Object.values(AnnouncementVisibility), {
    message: 'Kimlerin göreceği PUBLIC ya da MEMBERS_ONLY olmalı.',
  });

/**
 * `POST /manage/:communitySlug/announcements` (plan 7.6). `visibility` zorunludur ve
 * varsayılanı yoktur: üyelere özel bir duyuru, alan unutulduğu için herkese açılmasın.
 */
export class CreateAnnouncementDto {
  @IsAnnouncementTitle()
  title: string;

  @IsAnnouncementContent()
  content: string;

  @IsAnnouncementVisibility()
  visibility: AnnouncementVisibility;
}

/**
 * `PATCH /manage/:communitySlug/announcements/:id`: yalnızca gönderilen alanlar değişir.
 * Yayın durumu buradan değişmez: yayımla ve yayından kaldır ayrı uçlardır.
 */
export class UpdateAnnouncementDto {
  @SkipIfNotSent()
  @IsAnnouncementTitle()
  title?: string;

  @SkipIfNotSent()
  @IsAnnouncementContent()
  content?: string;

  @SkipIfNotSent()
  @IsAnnouncementVisibility()
  visibility?: AnnouncementVisibility;
}
