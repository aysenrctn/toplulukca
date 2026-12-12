const LETTER_MAP: Record<string, string> = {
  ı: 'i',
  ş: 's',
  ğ: 'g',
  ü: 'u',
  ö: 'o',
  ç: 'c',
  â: 'a',
  î: 'i',
  û: 'u',
};

/**
 * Metni adreste kullanılabilir hâle getirir (plan 7.1): küçük harf, Türkçe karaktersiz,
 * kelimeler tire ile. Örnek: "Kordon Doğa Yürüyüşleri" → "kordon-doga-yuruyusleri".
 *
 * Benzersizliği sağlamaz; aynı slug varsa çağıran taraf karar verir
 * (toplulukta COMMUNITY_SLUG_TAKEN, etkinlikte kısa rastgele ek).
 */
export function slugify(text: string): string {
  return text
    .normalize('NFC')
    .toLocaleLowerCase('tr-TR')
    .replace(/[ışğüöçâîû]/g, (letter) => LETTER_MAP[letter])
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
