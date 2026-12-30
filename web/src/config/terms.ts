/*
  Kullanım koşulları (KAN-60, docs/kullanim-kosullari.md).
  Hukuki kontrolden geçip tarihi yazılmadan canlı derlemede yayımlanmaz: /kullanim-kosullari 404 döner, alt bilgide
  ve kayıt formunda bağlantısı çıkmaz. `npm run dev`'de taslak olarak görünür. "Bildir" bağlantıları buna bağlı değildir.
*/
export const terms = {
  /** Metin hukuki kontrolden geçti mi */
  reviewed: false as boolean,
  /** Son güncelleme tarihi, ör. "15 Ocak 2027" */
  updatedAt: "",
};

export const TERMS_PUBLISHED = terms.reviewed && Boolean(terms.updatedAt);

/** Sayfa ve bağlantıları gösterilsin mi: yayımlandıysa her yerde, taslakken yalnızca geliştirmede */
export const TERMS_VISIBLE = TERMS_PUBLISHED || process.env.NODE_ENV !== "production";
