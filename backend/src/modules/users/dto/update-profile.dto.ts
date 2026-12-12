import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { NoControlChars } from '../../../common/validation/text.js';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/**
 * `PATCH /me`: yalnızca gönderilen alanlar değişir. E-posta, şifre ve yöneticilik
 * buradan değiştirilemez; DTO'da olmadıkları için gönderilirse istek reddedilir.
 * Kurallar kayıt formuyla aynıdır (`RegisterDto`).
 */
export class UpdateProfileDto {
  // Ad boşaltılamaz: `null` de doğrulamadan geçmez.
  @ValidateIf((dto: UpdateProfileDto) => dto.fullName !== undefined)
  @Transform(trim)
  @IsString({ message: 'Ad soyad metin olmalı.' })
  @NoControlChars('Ad soyad')
  @MinLength(2, { message: 'Adınızı ve soyadınızı yazın.' })
  @MaxLength(100, { message: 'Ad soyad en fazla 100 karakter olabilir.' })
  fullName?: string;

  /** `null` ya da boş metin telefonu siler. */
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'Telefon metin olmalı.' })
  @NoControlChars('Telefon')
  @MaxLength(20, { message: 'Telefon en fazla 20 karakter olabilir.' })
  phone?: string | null;

  /** `null` ya da boş metin şehri siler. */
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'Şehir metin olmalı.' })
  @NoControlChars('Şehir')
  @MaxLength(50, { message: 'Şehir en fazla 50 karakter olabilir.' })
  city?: string | null;

  @ValidateIf(
    (dto: UpdateProfileDto) => dto.emailNotificationsEnabled !== undefined,
  )
  @IsBoolean({ message: 'E-posta bildirim tercihi açık ya da kapalı olmalı.' })
  emailNotificationsEnabled?: boolean;
}
