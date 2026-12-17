/**
 * Metni "içinde geçiyor mu" aramasına çevirir: `LIKE '%metin%'` (plan 7.4).
 * `%`, `_` ve `\` kaçışlanır; yoksa kullanıcının yazdığı `%` bütün kayıtlarla eşleşirdi.
 */
export function containsPattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, '\\$&')}%`;
}
