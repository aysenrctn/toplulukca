import { useId, type CSSProperties, type ReactNode } from "react";
import type { Tint } from "@/lib/types";
import { cx } from "./ui";
import m from "./wave.module.css";

/*
  Dört köşeli yıldızlar: yalnızca dalgalı başlığın sağındaki boşlukta. Sırayla parlar ve çizgilerle
  birleşip takımyıldız olurlar: tek tek duranlar bir topluluk kurar. `turn` parlama sırasıdır.
*/
const SPARKS = [
  { x: 60, y: 70, size: 1.1, opacity: 0.55, turn: 0 },
  { x: 210, y: 28, size: 0.8, opacity: 0.4, turn: 1 },
  { x: 330, y: 110, size: 1.4, opacity: 0.6, turn: 2 },
  { x: 150, y: 190, size: 0.7, opacity: 0.4, turn: 3 },
  { x: 390, y: 220, size: 0.8, opacity: 0.35, turn: 5 },
];
/* Çizgiler, SPARKS sırasıyla; çizildikleri sıra dizideki yerleridir */
const LINKS = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 0],
  [2, 4],
].map(([from, to]) => {
  const a = SPARKS[from];
  const b = SPARKS[to];
  const gap = 15; // çizgi yıldıza değmez
  return {
    x: a.x,
    y: a.y,
    angle: Number(((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI).toFixed(2)),
    start: gap,
    length: Number((Math.hypot(b.x - a.x, b.y - a.y) - gap * 2).toFixed(1)),
  };
});
const turn = (i: number, opacity?: number) => ({ "--i": i, "--o": opacity }) as CSSProperties;

/*
  Dalgalı başlık: pembe zemin alt kenarda katman katman beyaza karışır, keskin çizgi yoktur.
  Zemin üst menünün arkasına uzanır (menü bu sayfalarda en üstteyken saydamdır, bkz. SiteHeader);
  uzama payı menünün yüksekliğidir: dar ekranda iki satır, lg ve üstünde tek satır.
  `tint` topluluğun rengidir (topluluk ve etkinlik sayfası); `compact` iç sayfaların alçak başlığıdır: yıldız ve yan dalga yoktur, yalnızca alt kenar dalgalıdır.
*/
export function WaveHero({
  children,
  tint = "pink",
  compact,
}: {
  children: ReactNode;
  tint?: Tint;
  compact?: boolean;
}) {
  // Next önceki sayfayı gizli tutabilir; sabit kimlik olsaydı dalga onun rengini alırdı.
  const id = useId();
  const base = `var(--color-${tint})`;
  const light = (pct: number) => `color-mix(in oklab, ${base} ${pct}%, var(--color-paper))`;
  const deep = (pct: number) => `color-mix(in oklab, ${base} ${pct}%, var(--color-ink))`;
  const c =
    tint === "pink"
      ? { mid: "#fae1e7", end: "#fff6f8", far: "#f3c3ce", near: "#efb4c2" }
      : { mid: light(72), end: light(22), far: deep(94), near: deep(89) };
  return (
    <section className="relative isolate">
      <svg
        viewBox="0 0 1440 620"
        preserveAspectRatio="none"
        aria-hidden
        className="absolute inset-x-0 -top-32 bottom-0 -z-10 h-[calc(100%+8rem)] w-full lg:-top-17 lg:h-[calc(100%+4.25rem)]"
      >
        <defs>
          <linearGradient id={`${id}-ground`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: base }} />
            <stop offset=".62" style={{ stopColor: c.mid }} />
            <stop offset="1" style={{ stopColor: c.end }} />
          </linearGradient>
          <linearGradient id={`${id}-far`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: c.far }} stopOpacity=".8" />
            <stop offset="1" style={{ stopColor: c.mid }} stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${id}-near`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: c.near }} stopOpacity=".75" />
            <stop offset="1" style={{ stopColor: base }} stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width="1440" height="620" fill={`url(#${id}-ground)`} />
        {/* Yandaki dalgalar dar ekranda sıkışıp keskinleşir, orada gösterilmez */}
        <g className={compact ? "hidden" : "max-md:hidden"}>
          <path d="M620 620C760 470 900 420 1030 300C1160 180 1290 170 1440 90V620Z" fill={`url(#${id}-far)`} />
          <path d="M760 620C880 520 1000 500 1110 400C1220 300 1320 310 1440 240V620Z" fill={`url(#${id}-near)`} />
        </g>
        <g fill="var(--color-paper)" className={cx(!compact && "hidden")}>
          <path opacity=".55" d="M0 530C220 596 430 596 660 566C880 538 1040 512 1200 534C1310 549 1380 570 1440 562V621H0Z" />
          <path d="M0 576C240 616 470 612 720 594C940 578 1090 560 1240 575C1330 584 1390 598 1440 594V621H0Z" />
        </g>
        <g fill="var(--color-paper)" className={cx(compact && "hidden")}>
          <path opacity=".45" d="M0 470C180 560 380 590 600 540C820 490 960 420 1140 450C1270 472 1360 520 1440 500V620H0Z" />
          <path opacity=".6" d="M0 520C220 600 430 600 660 560C880 522 1040 480 1200 510C1310 530 1380 560 1440 548V620H0Z" />
          <path d="M0 560C240 622 470 618 720 590C940 566 1090 540 1240 562C1330 576 1390 594 1440 588V621H0Z" />
        </g>
      </svg>
      {!compact && (
        <svg
          viewBox="0 0 420 300"
          aria-hidden
          className="absolute top-12 right-[max(1.5rem,calc(50%-37.5rem))] -z-10 w-105 fill-berry max-lg:hidden"
        >
          <g opacity=".35">
            {LINKS.map((l, i) => (
              <g key={i} transform={`translate(${l.x} ${l.y}) rotate(${l.angle}) translate(${l.start} 0)`}>
                <rect y="-.6" width={l.length} height="1.2" className={m.link} style={turn(i)} />
              </g>
            ))}
          </g>
          {SPARKS.map((s) => (
            <g key={s.x} transform={`translate(${s.x} ${s.y}) scale(${s.size})`}>
              <path
                opacity={s.opacity}
                d="M0-10 2-2 10 0 2 2 0 10-2 2-10 0-2-2Z"
                className={m.star}
                style={turn(s.turn, s.opacity)}
              />
            </g>
          ))}
        </svg>
      )}
      <div
        className={cx(
          "mx-auto max-w-6xl px-5",
          compact ? "pt-6 pb-16 sm:pt-8 sm:pb-18" : "pt-10 pb-32 sm:pt-18 sm:pb-42",
        )}
      >
        {children}
      </div>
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
