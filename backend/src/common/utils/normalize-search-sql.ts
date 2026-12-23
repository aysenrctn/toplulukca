import { TURKISH_COLLATION } from './turkish-collation.js';

/**
 * `normalizeSearch()` ile aynı sonucu veren SQL ifadesi (plan 7.4). Normalize edilmiş hâli
 * ayrı sütunda saklanmayan metinlerde aramak içindir (ör. kişi adı). Sütunun her satırı
 * istek anında hesaplanır; bu yüzden yalnızca önceden daraltılmış küçük kümelerde
 * (bir topluluğun üyeleri) kullanılır.
 *
 * `column` koddan gelen bir sütun adıdır; kullanıcı girdisi buraya asla verilmez.
 */
export function normalizeSearchSql(column: string): string {
  const lower = `lower(normalize(${column}, NFC) COLLATE "${TURKISH_COLLATION}")`;
  const plain = `translate(${lower}, 'ışğüöçâîû', 'isguocaiu')`;
  return `btrim(regexp_replace(${plain}, '\\s+', ' ', 'g'))`;
}
