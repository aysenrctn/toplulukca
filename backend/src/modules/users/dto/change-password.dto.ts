import { IsString, MaxLength, MinLength } from 'class-validator';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../../auth/dto/register.dto.js';

export class ChangePasswordDto {
  // Girişteki gibi en az uzunluk kuralı yoktur: kural değişse de eski şifre yazılabilmeli.
  @IsString({ message: 'Mevcut şifre metin olmalı.' })
  @MinLength(1, { message: 'Mevcut şifrenizi yazın.' })
  @MaxLength(PASSWORD_MAX_LENGTH, {
    message: `Şifre en fazla ${PASSWORD_MAX_LENGTH} karakter olabilir.`,
  })
  currentPassword: string;

  @IsString({ message: 'Yeni şifre metin olmalı.' })
  @MinLength(PASSWORD_MIN_LENGTH, {
    message: `Yeni şifre en az ${PASSWORD_MIN_LENGTH} karakter olmalı.`,
  })
  @MaxLength(PASSWORD_MAX_LENGTH, {
    message: `Yeni şifre en fazla ${PASSWORD_MAX_LENGTH} karakter olabilir.`,
  })
  newPassword: string;
}
