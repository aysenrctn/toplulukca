"use client";

import { useEffect, useState } from "react";
import { useSession } from "./session";
import { errorText, isApiError } from "@/lib/api-errors";

/* Tek düğmelik işlem: sürerken ikinci kez gönderilmez, hata düğmenin altında yazar */
export function useAction(run: () => Promise<void>) {
  const { refresh } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  // Next önceki sayfayı gizli tutar; dönünce eski hata görünmesin diye sayfadan çıkarken silinir.
  useEffect(() => () => setError(null), []);
  const start = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await run();
    } catch (e) {
      if (isApiError(e, "UNAUTHENTICATED")) return void refresh();
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, start, clearError: () => setError(null) };
}

export function ActionError({ error }: { error: unknown }) {
  return (
    <p role="alert" className="mt-2 text-sm font-medium text-no empty:hidden">
      {error ? errorText(error) : null}
    </p>
  );
}
