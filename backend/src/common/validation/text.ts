import { Matches } from 'class-validator';

/**
 * Serbest metin alanları için: kontrol karakteri (ör. NUL, ESC) içeremez.
 * PostgreSQL metin sütunları NUL kabul etmez; bu kural olmazsa öyle bir girdi 500 hatasına dönerdi.
 * Satır sonu ve sekme gereken çok satırlı alanlarda kullanılmaz.
 */
export const NoControlChars = (field: string): PropertyDecorator =>
  Matches(/^\P{Cc}*$/u, { message: `${field} geçersiz karakter içeriyor.` });

/** Çok satırlı metinler için: satır sonu ve sekme serbest, diğer kontrol karakterleri yasak. */
export const NoControlCharsMultiline = (field: string): PropertyDecorator =>
  Matches(/^(?:\P{Cc}|[\n\r\t])*$/u, {
    message: `${field} geçersiz karakter içeriyor.`,
  });
