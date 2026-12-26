"use client";

import { useEffect, useRef, useState } from "react";
import { buttonClass } from "./ui";
import { ActionError, useAction } from "./use-action";

/* Altı çizili işlem ve yerinde onayı; vazgeçince odak işleme döner */
export function AskFirst({
  action,
  about,
  question,
  detail,
  onYes,
}: {
  action: string;
  about: string;
  question: string;
  detail: string;
  onYes: () => void | Promise<void>;
}) {
  const { busy, error, start, clearError } = useAction(async () => onYes());
  const [asking, setAsking] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  useEffect(() => {
    if (!asking && refocus.current) opener.current?.focus();
    refocus.current = false;
  }, [asking]);

  if (!asking)
    return (
      <button
        ref={opener}
        type="button"
        onClick={() => setAsking(true)}
        className="mt-1 -mb-2 h-11 text-sm font-medium text-ink-2 underline underline-offset-2 transition-colors hover:text-ink"
      >
        {action}
        <span className="sr-only">: {about}</span>
      </button>
    );
  return (
    <div role="group" aria-label={`${question} ${about}`} className="mt-4 border-t border-line-2 pt-4">
      <p className="font-semibold">{question}</p>
      <p className="mt-1 text-sm text-ink-2">{detail}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={start} aria-disabled={busy} aria-busy={busy} className={buttonClass("dark")}>
          {busy ? "Gönderiliyor…" : action}
        </button>
        <button
          type="button"
          autoFocus
          onClick={() => {
            refocus.current = true;
            clearError();
            setAsking(false);
          }}
          className={buttonClass("ghost")}
        >
          Vazgeç
        </button>
      </div>
      <ActionError error={error} />
    </div>
  );
}
