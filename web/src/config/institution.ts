/*
  Kuruma özel metinler (plan 13. bölüm, karar #17).
  Pilot BANÜ öğrenci kulüpleri için; başka bir kurumda yalnızca bu dosya değişir.
  Arayüzün başka bir yerine kurum adı ya da yerleşke adı yazılmaz; etkinliğin yeri
  her zaman etkinliğin kendi verisinden gelir. Kurum logosu kullanılmaz.
*/
export const institution = {
  name: "Bandırma Onyedi Eylül Üniversitesi",
  shortName: "BANÜ",
};

export const siteTitle = `Toplulukça · ${institution.shortName} kulüpleri`;

export const siteDescription = `${institution.name} öğrenci kulüpleri, etkinlikleri ve duyuruları tek yerde.`;

/* Alt bilgideki ibare: sitenin üniversitenin resmî hizmeti olmadığını söyler. */
export const independenceNote = `${institution.name} öğrenci kulüpleri için hazırlanmış, açık kaynak ve bağımsız bir öğrenci projesi. Üniversitenin resmî sitesi değildir.`;
