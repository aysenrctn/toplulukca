"use client";

import { useCallback, useEffect, useState } from "react";

type State<T> = { key: string; data: T; error?: unknown } | { key: string; error: unknown };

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
  `keep`: sayfaya dönünce yeniden okunamazsa eldeki veri hatayla birlikte kalır; yarım kalan form kapanmaz.
*/
export function useLoad<T>(
  key: string | null,
  load: (key: string, signal?: AbortSignal) => Promise<T>,
  { keep = false } = {},
): Load<T> {
  const [state, setState] = useState<State<T> | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();
    load(key, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ key, data });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState((s) => (keep && s?.key === key && "data" in s ? { ...s, error } : { key, error }));
      },
    );
    return () => controller.abort();
  }, [key, load, attempt, keep]);

  const retry = useCallback(() => {
    setState((s) => (keep && s && "data" in s ? { key: s.key, data: s.data } : null));
    setAttempt((n) => n + 1);
  }, [keep]);

  const reload = useCallback(async () => {
    if (key === null) throw new Error("Okunacak bir şey yok.");
    const data = await load(key);
    // Bu sırada başka bir kayda geçildiyse geç gelen yanıt onun üstüne yazılmaz.
    setState((s) => (s?.key === key ? { key, data } : s));
    return data;
  }, [key, load]);

  const update = useCallback(
    // Bu sırada başka bir kayda geçildiyse onun verisi değiştirilmez.
    (change: (data: T) => T) => setState((s) => (s?.key === key && "data" in s ? { key, data: change(s.data) } : s)),
    [key],
  );

  const current = state?.key === key ? state : null;
  return {
    data: current && "data" in current ? current.data : undefined,
    error: current?.error,
    retry,
    reload,
    update,
  };
}
