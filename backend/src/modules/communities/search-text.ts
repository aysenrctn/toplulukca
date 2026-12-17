import { normalizeSearch } from '../../common/utils/normalize-search.js';
import { categoryLabel, isCategoryKey } from '../meta/meta.constants.js';

/**
 * Topluluğun `search_text` değeri (plan 5.3): ad, şehir ve kategorinin görünen adı.
 * Bu alanlardan birini yazan her kod yolu (seed, topluluk açma, düzenleme) değeri
 * bununla yeniden üretir; yoksa topluluk eski adıyla ya da şehriyle aranmaya devam eder.
 */
export function buildCommunitySearchText(community: {
  name: string;
  city: string;
  category: string;
}): string {
  const { name, city, category } = community;
  const label = isCategoryKey(category) ? categoryLabel(category) : '';
  return normalizeSearch(`${name} ${city} ${label}`);
}
