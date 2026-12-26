/** Sıradaki sayfa. Ekrandan kayıt kalktıysa son sayfa yeniden istenir; yoksa araya kayan kayıtlar atlanırdı. */
export const nextPage = (shown: number, limit: number) => Math.floor(shown / limit) + 1;

/** Zaten görünen kaydı ikinci kez eklemez */
export function mergeById<T extends { id: string }>(shown: T[], next: T[]): T[] {
  const known = new Set(shown.map((x) => x.id));
  return [...shown, ...next.filter((x) => !known.has(x.id))];
}
