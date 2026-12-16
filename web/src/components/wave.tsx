import type { ReactNode } from "react";

/* Dört köşeli yıldız: yalnızca dalgalı başlığın sağındaki boşlukta */
const SPARKS = [
  { x: 60, y: 70, size: 1.1, opacity: 0.55 },
  { x: 210, y: 28, size: 0.8, opacity: 0.4 },
  { x: 330, y: 110, size: 1.4, opacity: 0.6 },
  { x: 150, y: 190, size: 0.7, opacity: 0.4 },
  { x: 390, y: 220, size: 0.8, opacity: 0.35 },
];

/*
  Dalgalı başlık: pembe zemin alt kenarda katman katman beyaza karışır, keskin çizgi yoktur.
  Zemin üst menünün arkasına uzanır (menü bu sayfalarda en üstteyken saydamdır, bkz. SiteHeader);
  uzama payı menünün yüksekliğidir: mobilde iki satır, md ve üstünde tek satır.
*/
export function WaveHero({ children }: { children: ReactNode }) {
  return (
    <section className="relative isolate">
      <svg
        viewBox="0 0 1440 620"
        preserveAspectRatio="none"
        aria-hidden
        className="absolute inset-x-0 -top-32 bottom-0 -z-10 h-[calc(100%+8rem)] w-full md:-top-17 md:h-[calc(100%+4.25rem)]"
      >
        <defs>
          <linearGradient id="wave-ground" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--color-pink)" />
            <stop offset=".62" stopColor="#fae1e7" />
            <stop offset="1" stopColor="#fff6f8" />
          </linearGradient>
          <linearGradient id="wave-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f3c3ce" stopOpacity=".8" />
            <stop offset="1" stopColor="var(--color-blush)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="wave-near" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#efb4c2" stopOpacity=".75" />
            <stop offset="1" stopColor="var(--color-pink)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width="1440" height="620" fill="url(#wave-ground)" />
        {/* Yandaki dalgalar dar ekranda sıkışıp keskinleşir, orada gösterilmez */}
        <g className="max-md:hidden">
          <path d="M620 620C760 470 900 420 1030 300C1160 180 1290 170 1440 90V620Z" fill="url(#wave-far)" />
          <path d="M760 620C880 520 1000 500 1110 400C1220 300 1320 310 1440 240V620Z" fill="url(#wave-near)" />
        </g>
        <g fill="var(--color-paper)">
          <path opacity=".45" d="M0 470C180 560 380 590 600 540C820 490 960 420 1140 450C1270 472 1360 520 1440 500V620H0Z" />
          <path opacity=".6" d="M0 520C220 600 430 600 660 560C880 522 1040 480 1200 510C1310 530 1380 560 1440 548V620H0Z" />
          <path d="M0 560C240 622 470 618 720 590C940 566 1090 540 1240 562C1330 576 1390 594 1440 588V621H0Z" />
        </g>
      </svg>
      <svg
        viewBox="0 0 420 300"
        aria-hidden
        className="absolute top-12 right-[max(1.5rem,calc(50%-37.5rem))] -z-10 w-105 fill-berry max-lg:hidden"
      >
        {SPARKS.map((s) => (
          <path
            key={s.x}
            opacity={s.opacity}
            transform={`translate(${s.x} ${s.y}) scale(${s.size})`}
            d="M0-10 2-2 10 0 2 2 0 10-2 2-10 0-2-2Z"
          />
        ))}
      </svg>
      <div className="mx-auto max-w-6xl px-5 pt-10 pb-32 sm:pt-18 sm:pb-42">{children}</div>
    </section>
  );
}

function WaveEdge({ flip }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 1440 110"
      preserveAspectRatio="none"
      aria-hidden
      className={flip ? "block h-28 w-full rotate-180" : "block h-28 w-full"}
    >
      <g fill="var(--color-blush)">
        <path opacity=".55" d="M0 60C240 0 470 10 720 44C960 76 1190 74 1440 20V111H0Z" />
        <path d="M0 86C260 30 480 40 740 70C980 98 1200 92 1440 52V111H0Z" />
      </g>
    </svg>
  );
}

/* Üstü ve altı dalgalı açık pembe bölüm */
export function WaveBand({ children }: { children: ReactNode }) {
  return (
    <div>
      <WaveEdge />
      <div className="-my-px bg-blush">
        <div className="mx-auto max-w-6xl px-5 py-5">{children}</div>
      </div>
      <WaveEdge flip />
    </div>
  );
}
