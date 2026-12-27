"use client";

import { useEffect, useState } from "react";
import { useSession } from "./session";
import { errorText, isApiError } from "@/lib/api-errors";

/* Tek düğmelik işlem: sürerken ikinci kez gönderilmez, hata düğmenin altında yazar */
export function useAction<A extends unknown[] = []>(run: (...args: A) => Promise<void>) {
  const { refresh } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  // Next önceki sayfayı gizli tutar; dönünce eski hata görünmesin diye sayfadan çıkarken silinir.
  useEffect(() => () => setError(null), []);
  const start = async (...args: A) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await run(...args);
    } catch (e) {
      if (isApiError(e, "UNAUTHENTICATED")) return void refresh();
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, start, clearError: () => setError(null) };
}

/* `text`: hata kodunun genel metni bu işleme uymuyorsa onun yerine */
export function ActionError({ error, text }: { error: unknown; text?: string }) {
  return (
    <p role="alert" className="mt-2 text-sm font-medium text-no empty:hidden">
      {error ? (text ?? errorText(error)) : null}
    </p>
  );
}
