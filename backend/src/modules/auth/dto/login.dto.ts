import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { PASSWORD_MAX_LENGTH, normalizeEmail } from './register.dto.js';

export class LoginDto {
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'Geçerli bir e-posta adresi girin.' })
  @MaxLength(254, { message: 'E-posta adresi çok uzun.' })
  email: string;

  // Girişte en az uzunluk kuralı yoktur: kural ileride değişirse eski şifreler de girebilmeli.
  @IsString({ message: 'Şifre metin olmalı.' })
  @MinLength(1, { message: 'Şifrenizi yazın.' })
  @MaxLength(PASSWORD_MAX_LENGTH, {
    message: `Şifre en fazla ${PASSWORD_MAX_LENGTH} karakter olabilir.`,
  })
  password: string;
}
