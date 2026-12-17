import type { ReactNode } from "react";

/*
  Çizimlerin ortak parçaları (StandArt, community-art). İzometriktir: x sağ-aşağı, y sol-aşağı, z yukarı gider.
  Yüzeylerin içi düz koordinatla çizilir, eğimi `Face` verir. Renkler yalnızca tasarım tokenlarından gelir.
*/
const C = 0.866;
export const at = (x: number, y: number, z: number) => [(x - y) * C, (x + y) / 2 - z] as const;
export const points = (...ps: [number, number, number][]) =>
  ps.map((p) => at(...p).map((n) => n.toFixed(1)).join(",")).join(" ");

export const mix = (a: string, pct: number, b: string) => `color-mix(in oklab, var(--color-${a}) ${pct}%, var(--color-${b}))`;
export const INK = "var(--color-ink)";
export const PAPER = "var(--color-paper)";
export const BERRY = "var(--color-berry)";
export const PLUM = "var(--color-plum)";
export const LEAF = mix("ok", 78, "sage");
export const LEAF_DARK = "var(--color-ok)";

export type Fill = [string, string, string];
export const PLUM_DARK = mix("plum", 82, "ink");
export const PLUM_BOX: Fill = [PLUM, PLUM, PLUM_DARK];
export const SHADOW = { fill: INK, opacity: 0.1 };

type Plane = "front" | "side" | "top";
const SKEW: Record<Plane, string> = {
  front: `${C} .5 0 1`,
  side: `${C} -.5 0 1`,
  top: `${C} .5 -${C} .5`,
};

export function Face({ plane, from, children }: { plane: Plane; from: [number, number, number]; children: ReactNode }) {
  const [x, y] = at(...from);
  return <g transform={`matrix(${SKEW[plane]} ${x.toFixed(1)} ${y.toFixed(1)})`}>{children}</g>;
}

/* Dik prizma: görünen üç yüzü çizer. `at` arka-sol-alt köşe, `size` x, y, z uzunluğu. */
export function Box({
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

/* Stand masasındaki yerinde durur; tek başına kullanırken viewBox ona göre seçilir. `screen`: 64x46 ekranın içi. */
export function Laptop({ screen }: { screen?: ReactNode }) {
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
        {screen ?? (
          <>
            <rect x="9" y="9" width="20" height="5" rx="2.5" fill={BERRY} />
            <path d="M11 21H28M11 28H28M11 35H22" stroke={edge} strokeWidth="3" strokeLinecap="round" />
            <rect x="35" y="9" width="20" height="27" rx="3" fill="var(--color-pink)" />
          </>
        )}
      </Face>
    </>
  );
}
