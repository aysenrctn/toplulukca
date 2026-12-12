import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { NoControlChars } from '../../../common/validation/text.js';

export const PASSWORD_MIN_LENGTH = 8;
/** Üst sınır: çok uzun girdilerle hash işlemini yormayı engeller. */
export const PASSWORD_MAX_LENGTH = 128;

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** E-posta küçük harfe çevrilip saklanır (plan 5.1). */
export const normalizeEmail = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class RegisterDto {
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'Geçerli bir e-posta adresi girin.' })
  @MaxLength(254, { message: 'E-posta adresi çok uzun.' })
  email: string;

  @IsString({ message: 'Şifre metin olmalı.' })
  @MinLength(PASSWORD_MIN_LENGTH, {
    message: `Şifre en az ${PASSWORD_MIN_LENGTH} karakter olmalı.`,
  })
  @MaxLength(PASSWORD_MAX_LENGTH, {
    message: `Şifre en fazla ${PASSWORD_MAX_LENGTH} karakter olabilir.`,
  })
  password: string;

  @Transform(trim)
  @IsString({ message: 'Ad soyad metin olmalı.' })
  @NoControlChars('Ad soyad')
  @MinLength(2, { message: 'Adınızı ve soyadınızı yazın.' })
  @MaxLength(100, { message: 'Ad soyad en fazla 100 karakter olabilir.' })
  fullName: string;

  /** Zorunlu olup olmayacağı açık karar (plan 13, #10); şimdilik isteğe bağlı. */
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'Telefon metin olmalı.' })
  @NoControlChars('Telefon')
  @MaxLength(20, { message: 'Telefon en fazla 20 karakter olabilir.' })
  phone?: string;

  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'Şehir metin olmalı.' })
  @NoControlChars('Şehir')
  @MaxLength(50, { message: 'Şehir en fazla 50 karakter olabilir.' })
  city?: string;
}
