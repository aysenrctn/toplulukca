import { Transform } from 'class-transformer';
import { IsEmail, MaxLength } from 'class-validator';
import { normalizeEmail } from '../../auth/dto/register.dto.js';

/** `POST /platform/communities/:id/admins` (plan 7.10). */
export class AddPlatformAdminDto {
  /** Kayıtlı ve adresi doğrulanmış bir hesap olmalı; topluluğun üyesi olması gerekmez. */
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'Geçerli bir e-posta adresi gir.' })
  @MaxLength(254, { message: 'E-posta adresi çok uzun.' })
  email: string;
}
