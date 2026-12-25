/* Hesap alanlarının kuralları. Backend'deki RegisterDto, UpdateProfileDto ve ChangePasswordDto ile aynı olmalı. */
export const NAME_MIN = 2;
export const NAME_MAX = 100;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

export function nameError(value: string): string {
  const length = value.trim().length;
  if (length < NAME_MIN) return "Adını ve soyadını yaz.";
  return length > NAME_MAX ? `Ad soyad en fazla ${NAME_MAX} karakter olabilir.` : "";
}

export type PasswordValues = { current: string; next: string; confirm: string };

/** Hatasız alan boş metindir. Mevcut şifrede en az uzunluk aranmaz: kural değişse de eski şifre yazılabilmeli. */
export function passwordErrors({ current, next, confirm }: PasswordValues): PasswordValues {
  return {
    current: !current ? "Şu anki şifreni yaz." : current.length > PASSWORD_MAX ? "Şu anki şifren yanlış." : "",
    next: !next
      ? "Yeni şifreni yaz."
      : next.length < PASSWORD_MIN
        ? `Şifre en az ${PASSWORD_MIN} karakter olmalı.`
        : next.length > PASSWORD_MAX
          ? `Şifre en fazla ${PASSWORD_MAX} karakter olabilir.`
          : "",
    confirm: !confirm ? "Yeni şifreni bir kez daha yaz." : confirm !== next ? "İki şifre aynı değil." : "",
  };
}
