/**
 * Topluluk rengi için izinli değerler (plan 5.3, 7.11). Hex kodu değil, renk adı saklanır.
 * Frontend bu listeye güvenir; liste değişirse hem burası hem veritabanı kısıtı
 * (yeni bir migration ile) güncellenir.
 */
export const BRAND_COLORS = [
  'pink',
  'peach',
  'sage',
  'butter',
  'lilac',
  'coral',
  'mint',
  'sand',
] as const;

export type BrandColor = (typeof BRAND_COLORS)[number];
