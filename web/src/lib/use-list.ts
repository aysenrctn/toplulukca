"use client";

import { mergeById, nextPage } from "./list";
import { useLoad } from "./use-load";

type ListData<T> = { items: T[]; total: number };

/*
  Sayfa sayfa okunan liste. `path` süzgeçleri ve `limit`i içerir, sayfa numarası buradan eklenir.
  `load` bileşenin dışında tanımlanmalı (useLoad ile aynı kural).
*/
export function useList<T extends { id: string }, D extends ListData<T>>(
  path: string | null,
  limit: number,
  load: (path: string, signal?: AbortSignal) => Promise<D & ListData<T>>,
) {
  const state = useLoad(path, load);
  const { data, update } = state;
  const more = async () => {
    if (!path || !data) return;
    const next = await load(`${path}&page=${nextPage(data.items.length, limit)}`);
    update((d) => ({ ...d, total: next.total, items: mergeById(d.items, next.items) }));
  };
  /** Kaydı listeden kaldırır (ör. karar verilen başvuru) */
  const remove = (id: string) =>
    update((d) => {
      const items = d.items.filter((x) => x.id !== id);
      return { ...d, items, total: d.total - (d.items.length - items.length) };
    });
  return { ...state, more, remove, hasMore: !!data && data.items.length < data.total };
}
