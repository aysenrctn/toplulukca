/**
 * TRUST_PROXY değerini Express'in `trust proxy` ayarına çevirir (plan 7.2.3).
 * - boş/tanımsız → `false`: `X-Forwarded-For` yok sayılır, IP bağlantıdan okunur
 * - "1", "2" → aradaki güvenilen sunucu sayısı
 * - "10.0.0.5, 10.0.0.6" → güvenilen sunucu adresleri
 */
export function parseTrustProxy(
  value: string | undefined,
): false | number | string[] {
  const text = value?.trim() ?? '';
  if (text === '') return false;
  if (/^\d+$/.test(text)) return Number(text);
  return text.split(',').map((part) => part.trim());
}
