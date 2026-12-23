"use client";

import Link from "next/link";
import { useEffect } from "react";
import { buttonClass } from "@/components/ui";

/* Sayfa çizilirken beklenmeyen bir hata olursa görünür; üst menü ve alt bilgi yerinde kalır */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex max-w-xl flex-col items-start px-5 pt-16 pb-24 sm:pt-24">
      <h1 className="text-4xl leading-[1.06] font-semibold sm:text-5xl">Bu sayfa açılamadı</h1>
      <p className="mt-4 text-lg text-ink-2">
        Bizden kaynaklanan bir hata oluştu. Tekrar dene; yine açılmazsa biraz sonra gelip bakabilirsin.
      </p>
      <div className="mt-8 flex flex-wrap gap-2">
        <button type="button" onClick={() => retry()} className={buttonClass("primary")}>
          Tekrar dene
        </button>
        <Link href="/" className={buttonClass("outline")}>
          Ana sayfaya git
        </Link>
      </div>
    </main>
  );
}
