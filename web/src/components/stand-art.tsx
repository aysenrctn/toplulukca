import type { ReactNode } from "react";

/*
  Giriş sayfalarının çizimi: kampüste kurulmuş bir kulüp tanıtım standı. Süstür, ekran okuyucudan gizlidir.
  İzometriktir: x sağ-aşağı, y sol-aşağı, z yukarı gider. Yüzeylerin içi düz koordinatla çizilir, eğimi `Face` verir.
*/
const C = 0.866;
const at = (x: number, y: number, z: number) => [(x - y) * C, (x + y) / 2 - z] as const;
const points = (...ps: [number, number, number][]) =>
  ps.map((p) => at(...p).map((n) => n.toFixed(1)).join(",")).join(" ");

const mix = (a: string, pct: number, b: string) => `color-mix(in oklab, var(--color-${a}) ${pct}%, var(--color-${b}))`;
const INK = "var(--color-ink)";
const PAPER = "var(--color-paper)";
const BERRY = "var(--color-berry)";
const PLUM = "var(--color-plum)";
const LEAF = mix("ok", 78, "sage");
const LEAF_DARK = "var(--color-ok)";

type Plane = "front" | "side" | "top";
const SKEW: Record<Plane, string> = {
  front: `${C} .5 0 1`,
  side: `${C} -.5 0 1`,
  top: `${C} .5 -${C} .5`,
};

function Face({ plane, from, children }: { plane: Plane; from: [number, number, number]; children: ReactNode }) {
  const [x, y] = at(...from);
  return <g transform={`matrix(${SKEW[plane]} ${x.toFixed(1)} ${y.toFixed(1)})`}>{children}</g>;
}

/* Dik prizma: görünen üç yüzü çizer. `at` arka-sol-alt köşe, `size` x, y, z uzunluğu. */
function Box({
  at: [x, y, z],
  size: [w, d, h],
  fill: [top, front, side],
}: {
  at: [number, number, number];
  size: [number, number, number];
  fill: [string, string, string];
}) {
  return (
    <>
      <polygon fill={front} points={points([x, y + d, z + h], [x + w, y + d, z + h], [x + w, y + d, z], [x, y + d, z])} />
      <polygon fill={side} points={points([x + w, y + d, z + h], [x + w, y, z + h], [x + w, y, z], [x + w, y + d, z])} />
      <polygon fill={top} points={points([x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h])} />
    </>
  );
}

const POST: [string, string, string] = [PLUM, PLUM, mix("plum", 82, "ink")];

const STRIPES = [0, 1, 2, 3, 4, 5, 6];

export function StandArt({ className }: { className?: string }) {
  return (
    <svg viewBox="-148 -380 436 625" aria-hidden className={className}>
      {/* Yerdeki gölge */}
      <polygon fill={INK} opacity=".09" points={points([6, -2, 0], [304, -2, 0], [304, 118, 0], [6, 118, 0])} />

      {/* Arka direkler ve ilan panosu */}
      <Box at={[0, 0, 0]} size={[7, 7, 350]} fill={POST} />
      <Box at={[273, 0, 0]} size={[7, 7, 350]} fill={POST} />
      <Box at={[7, 0, 96]} size={[266, 5, 160]} fill={[PLUM, mix("sand", 88, "plum"), PLUM]} />
      <Face plane="front" from={[7, 5, 256]}>
        <Notes />
      </Face>

      {/* Masa ve örtüsü */}
      <Box at={[0, 10, 0]} size={[280, 100, 92]} fill={[PAPER, "var(--color-soft)", mix("pink", 80, "plum")]} />
      <Face plane="front" from={[0, 110, 92]}>
        <path d="M0 0H280V12H0Z" fill={BERRY} />
      </Face>
      <Face plane="side" from={[280, 110, 92]}>
        <path d="M0 0H100V12H0Z" fill="var(--color-berry-dark)" />
      </Face>

      <TableTop />

      {/* Ön direkler ve tente */}
      <Box at={[0, 103, 0]} size={[7, 7, 322]} fill={POST} />
      <Box at={[273, 103, 0]} size={[7, 7, 322]} fill={POST} />
      <polygon fill={mix("berry", 70, "plum")} points={points([294, -8, 367], [294, 122, 322], [294, 122, 312], [294, -8, 340])} />
      {STRIPES.map((i) => {
        const x = -14 + i * 44;
        return (
          <g key={i}>
            <polygon
              fill={i % 2 ? PAPER : BERRY}
              points={points([x, -8, 367], [x + 44.5, -8, 367], [x + 44.5, 122, 322], [x, 122, 322])}
            />
            <Face plane="front" from={[x, 122, 322]}>
              <path
                d="M0 0H44.5V14A22.25 15 0 0 1 0 14Z"
                fill={i % 2 ? "var(--color-berry-soft)" : "var(--color-berry-dark)"}
              />
            </Face>
          </g>
        );
      })}

      <Plant />
      <Basketball />
      <Football />
    </svg>
  );
}

/* Panoya iğnelenmiş kâğıtlar */
function Notes() {
  const pin = (x: number, y: number) => <circle cx={x} cy={y} r="3" fill={BERRY} />;
  return (
    <>
      <g transform="translate(5 30) rotate(-4 48 88)">
        <rect x="22" y="56" width="50" height="62" rx="3" fill={PAPER} />
        <path d="M22 59a3 3 0 0 1 3-3H69a3 3 0 0 1 3 3V70H22Z" fill={BERRY} />
        <text x="47" y="104" textAnchor="middle" fill={INK} className="font-display text-3xl font-medium">
          17
        </text>
      </g>
      <g transform="translate(4 42) rotate(3 116 80)">
        <rect x="88" y="50" width="62" height="48" rx="3" fill={PAPER} />
        <path d="M92 54H146V88H92Z" fill="var(--color-mint)" />
        <path d="M92 88 110 66 122 79 130 71 146 88Z" fill={LEAF} />
        <circle cx="134" cy="62" r="4.5" fill="var(--color-butter)" />
        {pin(119, 51)}
      </g>
      <g transform="translate(18 0) rotate(-2 190 84)">
        <rect x="166" y="48" width="44" height="56" rx="3" fill="var(--color-butter)" />
        {/* Yapılacaklar listesi: yazı yerine çizgi */}
        <path d="M172 62h6v6h-6ZM172 75h6v6h-6ZM172 88h6v6h-6Z" stroke={PLUM} strokeWidth="1.5" fill={PAPER} />
        <path d="M183 65H203M183 78H199M183 91H202" stroke={PLUM} strokeWidth="2.5" strokeLinecap="round" />
        <path d="m172.5 64.5 2.5 3 5-7M172.5 77.5l2.5 3 5-7" stroke={BERRY} strokeWidth="2" strokeLinecap="round" fill="none" />
        {pin(188, 51)}
      </g>
      <g transform="translate(3 40) rotate(4 240 80)">
        <rect x="222" y="54" width="36" height="46" rx="3" fill="var(--color-lilac)" />
        <path d="M229 70H251M229 79H251M229 88H243" stroke={PLUM} strokeWidth="2.5" strokeLinecap="round" />
        {pin(240, 57)}
      </g>
    </>
  );
}

/* Masanın üstü: yelkenli, başvuru kâğıdı, fotoğraf makinesi, bilgisayar, satranç taşı; arkadan öne çizilir */
function TableTop() {
  const [px, py] = at(214, 84, 92);
  const [bx, by] = at(35, 15, 92);
  return (
    <>
      <g transform={`translate(${bx} ${by}) scale(.8)`}>
        <ellipse cx="4" cy="3" rx="30" ry="9" fill={INK} opacity=".12" />
        <path d="M0-12V-66" stroke={PLUM} strokeWidth="3" strokeLinecap="round" />
        <path d="M4-64C20-48 25-32 25-18H4Z" fill={mix("coral", 80, "berry")} />
        <path d="M-4-56C-13-42-18-30-19-18H-4Z" fill={PAPER} />
        <path d="M-27-13H29C25-3 18 3 10 3H-10C-18 3-24-3-27-13Z" fill={BERRY} />
        <path d="M-27-13H29L27.5-9H-25.5Z" fill={PAPER} />
      </g>

      <Face plane="top" from={[26, 40, 92]}>
        <rect x="3" y="4" width="54" height="66" rx="4" fill={INK} opacity=".12" />
        <rect width="54" height="66" rx="4" fill={PLUM} />
        <rect x="4" y="7" width="46" height="55" rx="2" fill={PAPER} />
        <rect x="17" y="1" width="20" height="9" rx="3" fill="var(--color-butter)" />
        <path d="M22 22H44M22 34H44M22 46H38" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
        <path d="m10 22 2.5 3 4.5-5.5M10 34l2.5 3 4.5-5.5" stroke={BERRY} strokeWidth="2.5" fill="none" />
        <path d="M66 18V54" stroke={BERRY} strokeWidth="5" strokeLinecap="round" />
      </Face>

      <Box at={[214, 16, 92]} size={[46, 18, 30]} fill={[mix("ink", 78, "paper"), INK, mix("ink", 88, "paper")]} />
      <Box at={[228, 20, 122]} size={[17, 10, 7]} fill={[mix("ink", 78, "paper"), INK, mix("ink", 88, "paper")]} />
      <Face plane="front" from={[214, 34, 122]}>
        <rect width="46" height="7" fill="var(--color-peach)" />
        <circle cx="23" cy="17" r="11" fill={PAPER} />
        <circle cx="23" cy="17" r="7.5" fill={PLUM} />
        <circle cx="20.5" cy="14.5" r="2" fill={PAPER} />
      </Face>

      <Laptop />

      <g transform={`translate(${px} ${py})`}>
        <ellipse cx="4" cy="2" rx="19" ry="9" fill={INK} opacity=".12" />
        <path d="M-15-5V0A15 7 0 0 0 15 0V-5Z" fill={mix("plum", 80, "ink")} />
        <ellipse cy="-5" rx="15" ry="7" fill={PLUM} />
        <path d="M-9-6C-4-16-5-24-5-32H5C5-24 4-16 9-6A9 4 0 0 1-9-6Z" fill={PLUM} />
        <ellipse cy="-32" rx="9" ry="3.5" fill={mix("plum", 80, "ink")} />
        <circle cy="-43" r="10.5" fill={PLUM} />
        <circle cx="-3.5" cy="-46.5" r="2.5" fill={PAPER} opacity=".45" />
      </g>
    </>
  );
}

function Laptop() {
  const edge = mix("lilac", 62, "plum");
  return (
    <>
      <polygon fill={INK} opacity=".12" points={points([118, 40, 92], [190, 40, 92], [190, 90, 92], [118, 90, 92])} />
      <Box at={[120, 38, 92]} size={[64, 46, 4]} fill={["var(--color-lilac)", edge, edge]} />
      <Face plane="top" from={[120, 38, 96]}>
        <path d="M7 11H57M7 17.5H57M7 24H57" stroke={PLUM} strokeWidth="4.5" strokeDasharray="5 1.43" />
        <rect x="21" y="30" width="22" height="12" rx="2" fill={edge} />
      </Face>
      <Box at={[120, 36, 96]} size={[64, 3, 46]} fill={[edge, PLUM, edge]} />
      <Face plane="front" from={[120, 39, 142]}>
        <rect x="4" y="4" width="56" height="37" rx="1.5" fill={PAPER} />
        <rect x="9" y="9" width="20" height="5" rx="2.5" fill={BERRY} />
        <path d="M11 21H28M11 28H28M11 35H22" stroke={edge} strokeWidth="3" strokeLinecap="round" />
        <rect x="35" y="9" width="20" height="27" rx="3" fill="var(--color-pink)" />
      </Face>
    </>
  );
}

/* Önce saksı, sonra yapraklar: yapraklar toprağın ortasından çıkar ve saksının ağzının önüne gelir */
function Plant() {
  const [x, y] = at(352, 94, 0);
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="10" cy="3" rx="33" ry="12" fill={INK} opacity=".1" />
      <path d="M-21-36-16 0A16 7 0 0 0 16 0L21-36Z" fill={PAPER} />
      <path d="M7-36H21L16 0A16 7 0 0 1 7 6.3Z" fill="var(--color-berry-soft)" />
      <path d="M-25-48V-37A25 10 0 0 0 25-37V-48Z" fill={PAPER} />
      <path d="M7-48H25V-37A25 10 0 0 1 7-27.4Z" fill="var(--color-berry-soft)" />
      <ellipse cy="-48" rx="25" ry="10" fill={PAPER} />
      <ellipse cy="-48" rx="20.5" ry="7.5" fill={PLUM} />
      <path d="M-2-48C-12-76-28-92-40-94C-42-74-26-54-2-46Z" fill={LEAF} />
      <path d="M2-48C10-78 28-96 42-98C44-76 28-54 2-46Z" fill={LEAF} />
      <ellipse cy="-50" rx="7" ry="6" fill={LEAF_DARK} />
      <path d="M0-46C-14-72-12-104 2-124C16-104 16-72 2-46Z" fill={LEAF_DARK} />
      <path d="M1-52C0-74 0-94 2-110" stroke={LEAF} strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M0-44C-12-64-32-70-46-64C-40-48-20-40 0-44Z" fill={LEAF_DARK} />
      <path d="M0-44C12-66 32-74 46-68C40-50 20-40 0-44Z" fill={LEAF_DARK} />
    </g>
  );
}

function Football() {
  const [x, y] = at(128, 212, 0);
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="7" cy="2" rx="31" ry="9" fill={INK} opacity=".1" />
      <g transform="translate(0 -15) rotate(-16)">
        <path d="M-31 0C-20-21 20-21 31 0C20 21-20 21-31 0Z" fill={mix("left", 72, "plum")} />
        <path d="M-20-10.8Q-15 0-20 10.8M20-10.8Q15 0 20 10.8" stroke={PAPER} strokeWidth="3.5" fill="none" />
        <path
          d="M-10-5H10M-7.5-8.5V-1.5M-2.5-8.5V-1.5M2.5-8.5V-1.5M7.5-8.5V-1.5"
          stroke={PAPER}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
    </g>
  );
}

function Basketball() {
  const [x, y] = at(58, 190, 0);
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="10" cy="3" rx="30" ry="11" fill={INK} opacity=".1" />
      <g transform="translate(0 -22) rotate(-22)" stroke={PLUM} strokeWidth="2.5">
        <circle r="25" fill={mix("left", 45, "peach")} stroke="none" />
        <path fill="none" d="M-25 0H25M0-25V25M-17.7-17.7A23 23 0 0 1-17.7 17.7M17.7-17.7A23 23 0 0 0 17.7 17.7" />
      </g>
    </g>
  );
}
