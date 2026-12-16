/**
 * Sabit listeler (plan 7.11). Yalnızca kodda tutulur ve `/meta` ile sunulur;
 * topluluk açma/düzenleme ve filtreler de bu listelere göre doğrulanır.
 */

/** 81 il, plaka sırasıyla. Veritabanında ve filtrelerde ilin adı saklanır. */
export const CITIES = [
  'Adana',
  'Adıyaman',
  'Afyonkarahisar',
  'Ağrı',
  'Amasya',
  'Ankara',
  'Antalya',
  'Artvin',
  'Aydın',
  'Balıkesir',
  'Bilecik',
  'Bingöl',
  'Bitlis',
  'Bolu',
  'Burdur',
  'Bursa',
  'Çanakkale',
  'Çankırı',
  'Çorum',
  'Denizli',
  'Diyarbakır',
  'Edirne',
  'Elazığ',
  'Erzincan',
  'Erzurum',
  'Eskişehir',
  'Gaziantep',
  'Giresun',
  'Gümüşhane',
  'Hakkari',
  'Hatay',
  'Isparta',
  'Mersin',
  'İstanbul',
  'İzmir',
  'Kars',
  'Kastamonu',
  'Kayseri',
  'Kırklareli',
  'Kırşehir',
  'Kocaeli',
  'Konya',
  'Kütahya',
  'Malatya',
  'Manisa',
  'Kahramanmaraş',
  'Mardin',
  'Muğla',
  'Muş',
  'Nevşehir',
  'Niğde',
  'Ordu',
  'Rize',
  'Sakarya',
  'Samsun',
  'Siirt',
  'Sinop',
  'Sivas',
  'Tekirdağ',
  'Tokat',
  'Trabzon',
  'Tunceli',
  'Şanlıurfa',
  'Uşak',
  'Van',
  'Yozgat',
  'Zonguldak',
  'Aksaray',
  'Bayburt',
  'Karaman',
  'Kırıkkale',
  'Batman',
  'Şırnak',
  'Bartın',
  'Ardahan',
  'Iğdır',
  'Yalova',
  'Karabük',
  'Kilis',
  'Osmaniye',
  'Düzce',
] as const;

export type City = (typeof CITIES)[number];

/** Topluluk kategorileri. Veritabanında ve filtrelerde `key` kullanılır. */
export const CATEGORIES = [
  { key: 'teknoloji', label: 'Teknoloji' },
  { key: 'sanat-kultur', label: 'Sanat ve kültür' },
  { key: 'spor-doga', label: 'Spor ve doğa' },
  { key: 'sosyal-sorumluluk', label: 'Sosyal sorumluluk' },
  { key: 'kariyer', label: 'Kariyer' },
  { key: 'denizcilik', label: 'Denizcilik' },
] as const;

export type CategoryKey = (typeof CATEGORIES)[number]['key'];

export const CATEGORY_KEYS: readonly CategoryKey[] = CATEGORIES.map(
  (category) => category.key,
);

const cityNames: ReadonlySet<string> = new Set(CITIES);
const categoryLabels: ReadonlyMap<string, string> = new Map(
  CATEGORIES.map((category) => [category.key, category.label]),
);

/** Değer 81 ilden biri mi (büyük/küçük harf ve yazım birebir). */
export function isCity(value: string): value is City {
  return cityNames.has(value);
}

export function isCategoryKey(value: string): value is CategoryKey {
  return categoryLabels.has(value);
}

/** Kategorinin ekranda görünen adı; arama metni (search_text) üretilirken de kullanılır. */
export function categoryLabel(key: CategoryKey): string {
  return categoryLabels.get(key) as string;
}

/** Şehirler, Türkçe alfabe sırasıyla (listelerde böyle gösterilir). */
export const CITIES_ALPHABETICAL: readonly City[] = [...CITIES].sort((a, b) =>
  a.localeCompare(b, 'tr'),
);
