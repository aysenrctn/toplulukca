import { IsString, MaxLength, MinLength } from 'class-validator';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from './register.dto.js';

/** Bağlantıdaki token için üst sınır; gerçek token 43 karakterdir. */
export const TOKEN_MAX_LENGTH = 200;

export class ResetPasswordDto {
  // Biçim denetlenmez: bozuk token da RESET_TOKEN_INVALID ile sonuçlanır, böylece
  // frontend "bağlantı geçersiz" durumunu tek hata koduyla ele alır.
  @IsString({ message: 'Bağlantı geçersiz.' })
  @MinLength(1, { message: 'Bağlantı geçersiz.' })
  @MaxLength(TOKEN_MAX_LENGTH, { message: 'Bağlantı geçersiz.' })
  token: string;

  @IsString({ message: 'Şifre metin olmalı.' })
  @MinLength(PASSWORD_MIN_LENGTH, {
    message: `Şifre en az ${PASSWORD_MIN_LENGTH} karakter olmalı.`,
  })
  @MaxLength(PASSWORD_MAX_LENGTH, {
    message: `Şifre en fazla ${PASSWORD_MAX_LENGTH} karakter olabilir.`,
  })
  password: string;
}
