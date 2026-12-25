import { api } from "./api";

/** Sayfalanan listelerin yanıtı (plan 6) */
export type Page<T> = { items: T[]; meta: { total: number } };

const PAGE_SIZE = 50; // backend'in izin verdiği en büyük sayfa

/** Listenin bütün sayfalarını okur. Okurken sıra değişirse aynı kayıt iki sayfada gelebilir; bir kez döner. */
export async function loadAll<T>(path: string, keyOf: (item: T) => string, signal?: AbortSignal): Promise<T[]> {
  const join = path.includes("?") ? "&" : "?";
  const page = (n: number) => api<Page<T>>(`${path}${join}limit=${PAGE_SIZE}&page=${n}`, { signal });
  const first = await page(1);
  const rest = await Promise.all(
    Array.from({ length: Math.ceil(first.meta.total / PAGE_SIZE) - 1 }, (_, i) => page(i + 2)),
  );
  return [...new Map([first, ...rest].flatMap((r) => r.items).map((item) => [keyOf(item), item])).values()];
}
