import type { City } from "@/lib/cities";

/*
  Kuruma özel metinler (plan 13. bölüm, karar #17).
  Pilot BANÜ öğrenci toplulukları için; başka bir kurumda yalnızca bu dosya değişir.
  Arayüzün başka bir yerine kurum adı ya da yerleşke adı yazılmaz; etkinliğin yeri
  her zaman etkinliğin kendi verisinden gelir. Kurum logosu kullanılmaz.
*/
export const institution = {
  name: "Bandırma Onyedi Eylül Üniversitesi",
  shortName: "BANÜ",
  /** Kampüsün ili; topluluk açarken seçili gelir */
  city: "Balıkesir" satisfies City as City,
  /** Projenin ortak e-postası; topluluk açtırmak isteyenler buraya yazar. Boşsa sitede "yakında" yazar, yayından önce doldurulmalı. */
  contactEmail: "toplulukca.iletisim@gmail.com",
};

export const siteTitle = `Toplulukça · ${institution.shortName} toplulukları`;

export const siteDescription = `${institution.name} öğrenci toplulukları, etkinlikleri ve duyuruları tek yerde.`;

/* Alt bilgideki ibare: sitenin üniversitenin resmî hizmeti olmadığını söyler. */
export const independenceNote = `${institution.name} öğrenci toplulukları için hazırlanmış, açık kaynak ve bağımsız bir öğrenci projesi. Üniversitenin resmî sitesi değildir.`;
