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
 * Arama metnini normalize eder (plan 7.4). Hem saklanan `search_text` değerine
 * hem kullanıcının aradığı metne aynı şekilde uygulanır.
 *
 * 0. Unicode NFC: "ö" tek karakter de olsa, "o" + ayrı iki nokta işareti de olsa
 *    (bazı klavye ve kopyala-yapıştır kaynakları böyle üretir) aynı hâle gelir
 * 1. `tr-TR` ile küçük harf (İ→i, I→ı)
 * 2. Türkçe ve şapkalı harfler sade hâline (ı→i, ş→s, ğ→g, ü→u, ö→o, ç→c, â→a ...)
 * 3. Baştaki/sondaki boşluklar atılır, art arda boşluklar teke iner
 *
 * Sonuç: "ISPARTA", "ısparta" ve "isparta" aynı metne dönüşür.
 */
export function normalizeSearch(text: string): string {
  return text
    .normalize('NFC')
    .toLocaleLowerCase('tr-TR')
    .replace(/[ışğüöçâîû]/g, (letter) => LETTER_MAP[letter])
    .replace(/\s+/g, ' ')
    .trim();
}
