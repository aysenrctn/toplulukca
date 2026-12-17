import { IsBoolean, ValidateIf } from 'class-validator';
import {
  IsCommunityName,
  IsCommunitySlug,
} from './platform-community-fields.js';

/** Gönderilmeyen alan atlanır, ama `null` doğrulamadan geçmez: bu alanlar boşaltılamaz. */
const SkipIfNotSent = (): PropertyDecorator =>
  ValidateIf((_dto, value) => value !== undefined);

/**
 * `PATCH /platform/communities/:id` (plan 7.10): yalnızca gönderilen alanlar değişir.
 * Sayfanın kendisi (tanıtım, şehir, kategori, renk) burada yoktur; onu topluluğun
 * yöneticisi düzenler (plan 7.4).
 */
export class UpdatePlatformCommunityDto {
  @SkipIfNotSent()
  @IsCommunityName()
  name?: string;

  /** Değişince eski adres çalışmaz; yönlendirme yapılmaz. */
  @SkipIfNotSent()
  @IsCommunitySlug()
  slug?: string;

  /** Pasif topluluk keşifte görünmez, sayfası 404 döner; yöneticileri paneli kullanır. */
  @SkipIfNotSent()
  @IsBoolean({ message: 'Aktiflik bilgisi true ya da false olmalı.' })
  isActive?: boolean;
}
