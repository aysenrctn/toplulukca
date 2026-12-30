"use client";

import { useSyncExternalStore } from "react";
import { cx } from "./ui";
import { institution } from "@/config/institution";
import { reportUrl, type Reported } from "@/lib/report";

const never = () => () => {};

/* İletişim adresi boşsa çizilmez */
export function ReportLink({ className, ...content }: Reported & { className?: string }) {
  // Sitenin adresi sunucuda bilinmez
  const origin = useSyncExternalStore(never, () => window.location.origin, () => "");
  if (!institution.contactEmail) return null;
  return (
    <a
      href={reportUrl(content, origin)}
      aria-label={`Bildir: ${content.title}`}
      className={cx("font-medium text-ink-2 underline underline-offset-2", className)}
    >
      Bildir
    </a>
  );
}

/* Sayfa sonundaki not. Adres de yazar: e-posta uygulaması olmayan cihazda bağlantı bir şey açmaz. */
export function ReportNote(content: Reported) {
  if (!institution.contactEmail) return null;
  return (
    <p className="mt-12 max-w-prose border-t border-line-2 pt-4 text-sm text-muted">
      Bu sayfada uygunsuz bir şey mi gördün? <ReportLink {...content} /> ya da{" "}
      <span className="wrap-anywhere select-all">{institution.contactEmail}</span> adresine yaz.
    </p>
  );
}
