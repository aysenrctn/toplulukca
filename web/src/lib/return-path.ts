/*
  Girişten önce bakılan sayfa `?donus=/k/satranc` ile taşınır, girişten sonra oraya dönülür.
  Değer adres çubuğundan geldiği için güvenilmez: yalnızca sitenin kendi yolları kabul edilir,
  yoksa hazırlanmış bir bağlantı kişiyi girişten sonra başka siteye götürebilirdi.
*/
export const RETURN_PARAM = "donus";

const BASE = "http://site.invalid";
// Girişten sonra dönülmesi anlamsız sayfalar
const SKIPPED = ["/", "/giris", "/kayit", "/sifre-sifirla"];

/** Güvenli iç yol ya da null */
export function safeReturnPath(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("/")) return null;
  let url: URL;
  try {
    // Tarayıcının çözdüğü gibi çözülür: "//site.com", "/\site.com" ve araya sekme konmuş hâlleri burada elenir.
    url = new URL(value, BASE);
  } catch {
    return null;
  }
  // "/.//site.com" çözülünce yol "//site.com" olur; o da başka siteye gider.
  if (url.origin !== BASE || url.pathname.startsWith("//")) return null;
  return SKIPPED.includes(url.pathname) ? null : url.pathname + url.search;
}

/** Giriş ya da kayıt bağlantısına dönülecek sayfayı ekler */
export function withReturn(href: string, from: unknown): string {
  const path = safeReturnPath(from);
  return path ? `${href}?${new URLSearchParams({ [RETURN_PARAM]: path })}` : href;
}
