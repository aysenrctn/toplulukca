/**
 * E-postalardaki ve .ics dosyalarındaki bağlantıların site (frontend) yolları (plan 7.13).
 * Bir sayfanın adresi değişirse yalnızca bu dosya düzeltilir.
 */
export const APP_PATHS = {
  passwordReset: '/sifre-sifirla',
  emailVerification: '/eposta-dogrula',
  community: (slug: string) => `/k/${slug}`,
  event: (slug: string) => `/e/${slug}`,
} as const;

/** `APP_URL` ile yolu birleştirir; `query` değerleri adrese güvenli biçimde eklenir. */
export function appLink(
  appUrl: string,
  path: string,
  query: Record<string, string> = {},
): string {
  const url = new URL(path, appUrl);
  for (const [key, value] of Object.entries(query)) {
    url.searchParams.set(key, value);
  }
  return url.toString();
}

export const passwordResetLink = (appUrl: string, token: string): string =>
  appLink(appUrl, APP_PATHS.passwordReset, { token });

export const emailVerificationLink = (appUrl: string, token: string): string =>
  appLink(appUrl, APP_PATHS.emailVerification, { token });

export const communityLink = (appUrl: string, slug: string): string =>
  appLink(appUrl, APP_PATHS.community(slug));

export const eventLink = (appUrl: string, slug: string): string =>
  appLink(appUrl, APP_PATHS.event(slug));
