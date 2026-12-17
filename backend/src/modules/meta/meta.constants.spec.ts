import { normalizeSearch } from '../../common/utils/normalize-search.js';
import {
  CATEGORIES,
  categoryLabel,
  CITIES,
  CITIES_ALPHABETICAL,
  isCategoryKey,
  isCity,
} from './meta.constants.js';

describe('meta sabitleri', () => {
  it('81 il var ve hiçbiri tekrar etmiyor (arama biçiminde de)', () => {
    expect(CITIES).toHaveLength(81);
    expect(new Set(CITIES.map((city) => normalizeSearch(city))).size).toBe(81);
  });

  it('alfabetik liste Türkçe sıraya göre', () => {
    expect(CITIES_ALPHABETICAL).toHaveLength(81);
    expect(CITIES_ALPHABETICAL.slice(0, 4)).toEqual([
      'Adana',
      'Adıyaman',
      'Afyonkarahisar',
      'Ağrı',
    ]);
    // Ç, C'den; İ, I'dan; Ş, S'den sonra gelir.
    const index = (city: string) => CITIES_ALPHABETICAL.indexOf(city as never);
    expect(index('Çanakkale')).toBeGreaterThan(index('Bursa'));
    expect(index('Çorum')).toBeLessThan(index('Denizli'));
    expect(index('İstanbul')).toBeGreaterThan(index('Iğdır'));
    expect(index('Şanlıurfa')).toBeGreaterThan(index('Sivas'));
    expect(CITIES_ALPHABETICAL.at(-1)).toBe('Zonguldak');
  });

  it('plandaki 6 kategori, anahtarları benzersiz', () => {
    expect(CATEGORIES.map((category) => category.key)).toEqual([
      'teknoloji',
      'sanat-kultur',
      'spor-doga',
      'sosyal-sorumluluk',
      'kariyer',
      'denizcilik',
    ]);
    expect(categoryLabel('sanat-kultur')).toBe('Sanat ve kültür');
  });

  it('isCity ve isCategoryKey yalnızca listedeki değeri kabul eder', () => {
    expect(isCity('Balıkesir')).toBe(true);
    expect(isCity('balikesir')).toBe(false);
    expect(isCity('Atlantis')).toBe(false);
    expect(isCategoryKey('teknoloji')).toBe(true);
    expect(isCategoryKey('Teknoloji')).toBe(false);
  });
});
