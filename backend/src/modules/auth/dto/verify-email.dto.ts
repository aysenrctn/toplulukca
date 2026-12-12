import { IsString, MaxLength, MinLength } from 'class-validator';
import { TOKEN_MAX_LENGTH } from './reset-password.dto.js';

export class VerifyEmailDto {
  @IsString({ message: 'Bağlantı geçersiz.' })
  @MinLength(1, { message: 'Bağlantı geçersiz.' })
  @MaxLength(TOKEN_MAX_LENGTH, { message: 'Bağlantı geçersiz.' })
  token: string;
}
