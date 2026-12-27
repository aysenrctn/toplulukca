import type { CurrentUser } from "./types";

/** GET /auth/me, kayıt ve giriş yanıtı: kişinin kendi hesabı. Yalnızca kullandığımız alanlar. */
export type UserResponse = {
  id: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  isPlatformAdmin: boolean;
  emailNotificationsEnabled: boolean;
};

/** Ad soyadın baş harfleri: ilk ve son kelime, Türkçe büyük harfle */
export function initialsOf(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return picked.map((w) => [...w][0].toLocaleUpperCase("tr-TR")).join("");
}

export const toCurrentUser = (u: UserResponse): CurrentUser => ({
  name: u.fullName,
  initials: initialsOf(u.fullName),
  email: u.email,
  emailVerified: u.emailVerified,
  platformAdmin: u.isPlatformAdmin,
  emailNotifications: u.emailNotificationsEnabled,
});

/** Yeniden okuma sonucu. Sunucuya ulaşılamadıysa açık oturum korunur: kısa bir kesintide sayfa ve yazılanlar kaybolmaz. */
export const afterRefresh = <T extends { status: string }>(current: T, next: T): T =>
  current.status === "member" && next.status === "error" ? current : next;
