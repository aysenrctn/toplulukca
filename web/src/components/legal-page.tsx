import type { ReactNode } from "react";
import { WaveHero } from "./wave";
import { institution } from "@/config/institution";

/* Uzun, bölümlü yasal metinlerin ortak sayfası: KVKK aydınlatma metni ve kullanım koşulları */

export type LegalSection = { id: string; title: string; body: ReactNode };

export function LegalPage({
  title,
  updatedAt,
  draft,
  intro,
  sections,
}: {
  title: string;
  updatedAt: string;
  /** Taslaksa nedeni; yayımlanan metinde false */
  draft: string | false;
  intro: ReactNode;
  sections: LegalSection[];
}) {
  return (
    <main>
      <WaveHero compact>
        <h1 className="max-w-3xl text-4xl leading-[1.06] font-semibold sm:text-5xl">{title}</h1>
        <p className="mt-3 text-ink-2">
          Son güncelleme: <Pending value={updatedAt} label="tarih" />
        </p>
      </WaveHero>
      <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-8 px-5 pb-24 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <Contents sections={sections} />
        <div className="max-w-2xl min-w-0 text-ink-2">
          {draft && (
            <p className="mb-8 rounded-2xl bg-wait-soft p-5 text-ink">
              <Strong>Bu metin taslak.</Strong> {draft} Canlı sitede yayımlanmaz.
            </p>
          )}
          <p className="text-lg">{intro}</p>
          {sections.map((s) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-baslik`} className="mt-12 max-lg:scroll-mt-10">
              <h2 id={`${s.id}-baslik`} className="text-2xl leading-tight font-semibold text-ink">
                {s.title}
              </h2>
              <div className="mt-4 space-y-4">{s.body}</div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}

/* Bölüm listesi: geniş ekranda solda sabit durur, dar ekranda metnin üstünde kapalı açılır */
function Contents({ sections }: { sections: LegalSection[] }) {
  const links = sections.map((s) => (
    <li key={s.id}>
      <a
        href={`#${s.id}`}
        className="flex min-h-11 items-center text-sm font-medium text-ink-2 underline-offset-4 hover:text-ink hover:underline lg:min-h-9"
      >
        {s.title}
      </a>
    </li>
  ));
  return (
    <>
      <nav aria-label="Bu sayfada" className="max-lg:hidden">
        <div className="sticky top-24">
          <p className="font-semibold">Bu sayfada</p>
          <ul className="mt-2">{links}</ul>
        </div>
      </nav>
      <details className="rounded-2xl border border-line px-5 lg:hidden">
        <summary className="py-3.5 font-semibold">Bu sayfada</summary>
        <nav aria-label="Bu sayfada">
          <ul className="pb-3">{links}</ul>
        </nav>
      </details>
    </>
  );
}

export function Strong({ children }: { children: ReactNode }) {
  return <strong className="font-semibold text-ink">{children}</strong>;
}

export function Bullets({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-2 pl-5 marker:text-field">{children}</ul>;
}

export function Mail({ subject }: { subject?: string }) {
  const email = institution.contactEmail;
  return (
    <a
      href={`mailto:${email}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`}
      className="font-semibold wrap-anywhere text-ink underline underline-offset-2"
    >
      {email}
    </a>
  );
}

/* Belli olmayan bilgi: doluysa düz yazı, boşsa sarı işaret */
export function Pending({ value, label }: { value: string; label: string }) {
  if (value) return value;
  return (
    <mark className="rounded bg-wait-soft box-decoration-clone px-1.5 py-0.5 text-wait">{label}: belirlenecek</mark>
  );
}
