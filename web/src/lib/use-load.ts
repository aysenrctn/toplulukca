"use client";

import { useCallback, useEffect, useState } from "react";

type State<T> = { key: string; data: T } | { key: string; error: unknown };

export type Load<T> = {
  /** İlk yanıt gelene kadar boş */
  data?: T;
  error?: unknown;
  /** Hatadan sonra baştan dener */
  retry: () => void;
  /** Ekrandakini silmeden yeniden okur; başarısızsa hata fırlatır */
  reload: () => Promise<T>;
  /** Bir işlemin sonucunu sunucuya yeniden sormadan ekrana yansıtır */
  update: (change: (data: T) => T) => void;
};

/*
  Veriyi tarayıcıda okur. `key` değişince yeniden okunur, eski anahtarın yanıtı gösterilmez; null ise istek atılmaz.
  `load` bileşenin dışında tanımlanmalı (her çizimde yeni fonksiyon olursa istek tekrarlanır).
*/
export function useLoad<T>(key: string | null, load: (key: string, signal?: AbortSignal) => Promise<T>): Load<T> {
  const [state, setState] = useState<State<T> | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();
    const settle = (next: State<T>) => {
      if (!controller.signal.aborted) setState(next);
    };
    load(key, controller.signal).then(
      (data) => settle({ key, data }),
      (error: unknown) => settle({ key, error }),
    );
    return () => controller.abort();
  }, [key, load, attempt]);

  const retry = useCallback(() => {
    setState(null);
    setAttempt((n) => n + 1);
  }, []);

  const reload = useCallback(async () => {
    if (key === null) throw new Error("Okunacak bir şey yok.");
    const data = await load(key);
    // Bu sırada başka bir kayda geçildiyse geç gelen yanıt onun üstüne yazılmaz.
    setState((s) => (s?.key === key ? { key, data } : s));
    return data;
  }, [key, load]);

  const update = useCallback(
    // Bu sırada başka bir kayda geçildiyse onun verisi değiştirilmez.
    (change: (data: T) => T) => setState((s) => (s?.key === key && "data" in s ? { ...s, data: change(s.data) } : s)),
    [key],
  );

  const current = state?.key === key ? state : null;
  return {
    data: current && "data" in current ? current.data : undefined,
    error: current && "error" in current ? current.error : undefined,
    retry,
    reload,
    update,
  };
}
