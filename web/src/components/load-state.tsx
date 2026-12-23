"use client";

import { buttonClass } from "./ui";
import { errorText } from "@/lib/api-errors";

/* Veri okunamadı: nedeni ve tekrar deneme */
export function LoadError({ title, error, onRetry }: { title: string; error: unknown; onRetry: () => void }) {
  return (
    <section role="alert" className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mt-2 text-ink-2">{errorText(error)}</p>
      <button type="button" onClick={onRetry} className={`${buttonClass("primary")} mt-6`}>
        Tekrar dene
      </button>
    </section>
  );
}
