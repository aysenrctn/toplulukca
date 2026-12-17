"use client";

import { useEffect, useRef, useState } from "react";
import { ApplicationsArt, BoardArt, CalendarArt, HallArt, PhoneArt, SceneFrame } from "./feature-scenes";
import { cx } from "./ui";

const FEATURES = [
  {
    title: "Başvurular",
    text: "Bekleyenleri tek listede kabul et ya da reddet. İşi diğer yöneticilerle paylaşabilirsin.",
    art: ApplicationsArt,
  },
  {
    title: "Duyurular",
    text: "Her duyuru için kimin göreceğini seç: herkes ya da yalnızca üyeler.",
    art: BoardArt,
  },
  {
    title: "Etkinlikler",
    text: "Tarihi, yeri ve kontenjanı gir. Yer dolunca kayıt kendiliğinden kapanır.",
    art: CalendarArt,
  },
  {
    title: "Yoklama",
    text: "Gelenleri işaretle, kayıt ve katılım sayılarını ayrı gör.",
    art: HallArt,
  },
  {
    title: "Bildirimler",
    text: "Etkinlik iptal olursa ya da yeri değişirse kayıtlılar hemen öğrenir.",
    art: PhoneArt,
  },
];

// Kaydırma payları: her madde 40svh sürer; ilki ve sonuncusu sahnenin ekrana girip çıkmasını da kapsar.
const ROWS = "grid-rows-[90svh_40svh_40svh_40svh_90svh]";

/*
  Neler yapabilirsin: `lg` ve üstünde sahne ekranda sabit kalır; solda bütün maddeler durur, kaydırdıkça
  sıradaki madde vurgulanır ve sağdaki çizim değişir. Maddeye tıklayınca ona gidilir.
  Dar ekranda sabit sahne yoktur: maddeler alt alta, her birinin çizimi kendi üstündedir.
*/
export function FeatureTour({ headingClass }: { headingClass: string }) {
  const [active, setActive] = useState(0);
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rows = Array.from(track.current?.children ?? []);
    // Ekranın tam ortasındaki ince çizgiyi kesen satırın maddesi etkindir.
    const seen = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((e) => e.isIntersecting);
        if (hit) setActive(rows.indexOf(hit.target));
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    rows.forEach((row) => seen.observe(row));
    return () => seen.disconnect();
  }, []);

  const goTo = (i: number) => track.current?.children[i].scrollIntoView({ block: "center" });

  return (
    <section id="ozellikler" className="relative mx-auto max-w-6xl px-5 pt-20 lg:h-[300svh] lg:pt-0">
      <div ref={track} aria-hidden className={cx("absolute inset-0 -z-10 grid max-lg:hidden", ROWS)}>
        {FEATURES.map((f) => (
          <div key={f.title} />
        ))}
      </div>

      <div className="lg:sticky lg:top-16 lg:grid lg:h-[calc(100svh-4rem)] lg:grid-cols-2 lg:items-center lg:gap-14">
        <div>
          <h2 className={headingClass}>Neler yapabilirsin</h2>
          <ol className="mt-6 grid gap-12 lg:gap-0">
            {FEATURES.map((f, i) => {
              const on = i === active;
              return (
                <li
                  key={f.title}
                  aria-current={on ? "true" : undefined}
                  className={cx(
                    "relative lg:border-l-4 lg:py-2.5 lg:pl-6 lg:transition-colors",
                    on ? "lg:border-berry" : "lg:border-line",
                  )}
                >
                  <Scene feature={f} active className="mb-5 h-72 lg:hidden" />
                  <h3
                    className={cx("text-2xl leading-tight font-semibold lg:text-xl lg:transition-colors", !on && "lg:text-muted")}
                  >
                    {f.title}
                    {/* Maddenin tamamı tıklanır */}
                    <button
                      type="button"
                      onClick={() => goTo(i)}
                      aria-label={`${f.title} maddesine git`}
                      className="absolute inset-0 rounded-lg max-lg:hidden"
                    />
                  </h3>
                  <p className={cx("mt-1 max-w-[54ch] text-ink-2 lg:transition-colors", !on && "lg:text-muted")}>
                    {f.text}
                  </p>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="relative h-[min(34rem,74svh)] max-lg:hidden">
          {FEATURES.map((f, i) => (
            <Scene
              key={f.title}
              feature={f}
              active={i === active}
              className={cx(
                "absolute inset-0 transition-[opacity,transform]",
                i === active ? "opacity-100" : i < active ? "-translate-y-6 opacity-0" : "translate-y-6 opacity-0",
              )}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

/* Sahne yalnızca ekrandayken ve sırası gelmişken oynar */
function Scene({
  feature,
  active,
  className,
}: {
  feature: (typeof FEATURES)[number];
  active: boolean;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.35 });
    if (box.current) seen.observe(box.current);
    return () => seen.disconnect();
  }, []);
  return (
    <div ref={box} aria-hidden className={className}>
      <SceneFrame play={active && inView}>
        <feature.art className="size-full" />
      </SceneFrame>
    </div>
  );
}
