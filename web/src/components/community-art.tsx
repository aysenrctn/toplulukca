import { BERRY, Box, Face, LEAF_DARK, Laptop, PAPER, PLUM, PLUM_BOX, PLUM_DARK, SHADOW, at, mix, points } from "./iso";

/* /topluluk-ac sayfasının küçük çizimleri: StandArt ile aynı dil. Süstür, ekran okuyucudan gizlidir. */

type ArtProps = { className?: string };

const HEART = "M0 9C-14 0-13-11-6.5-11-2.5-11 0-8 0-5.5 0-8 2.5-11 6.5-11 13-11 14 0 0 9Z";

/* ---- Küçük çizimler: "Kimler kullanabilir". Her biri kartın cümlesini anlatır. ---- */

/* Başvuru kâğıtları, üstünde kep */
export function StudentArt({ className }: ArtProps) {
  const [cx, cy] = at(36, 36, 52);
  const [ex, ey] = at(66, 36, 52);
  return (
    <svg viewBox="-92 -54 184 152" aria-hidden className={className}>
      <polygon {...SHADOW} points={points([4, -4, 0], [104, -4, 0], [104, 96, 0], [4, 96, 0])} />
      <Box at={[0, 0, 0]} size={[96, 96, 18]} fill={[PAPER, mix("lilac", 85, "paper"), mix("lilac", 85, "plum")]} />
      <Face plane="front" from={[0, 96, 18]}>
        <path d="M0 6H96M0 12H96" stroke={mix("lilac", 65, "plum")} strokeWidth="1.5" />
      </Face>
      <polygon
        fill="none"
        stroke={mix("lilac", 85, "plum")}
        strokeWidth="1.5"
        points={points([0, 0, 18], [96, 0, 18], [96, 96, 18], [0, 96, 18])}
      />
      <Face plane="top" from={[0, 0, 18]}>
        <path d="M12 84H52" stroke={PLUM} strokeWidth="5" strokeLinecap="round" />
        <path d="m68 80 6 7 13-15" stroke={LEAF_DARK} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Face>
      <Box at={[20, 20, 22]} size={[32, 32, 24]} fill={[PLUM, mix("plum", 70, "lilac"), PLUM_DARK]} />
      <Box at={[4, 4, 47]} size={[64, 64, 5]} fill={[PLUM, mix("plum", 70, "lilac"), PLUM_DARK]} />
      <path d={`M${cx} ${cy}L${ex} ${ey}V${ey + 20}`} stroke={BERRY} strokeWidth="3.5" fill="none" strokeLinejoin="round" />
      <ellipse cx={cx} cy={cy - 1} rx="5" ry="3" fill={BERRY} />
      <path d={`M${ex - 4} ${ey + 18}h8l2 15h-12Z`} fill={BERRY} />
    </svg>
  );
}

/* Bilgisayar ekranında dolmuş kontenjan çubuğu ve kilit */
export function WorkshopArt({ className }: ArtProps) {
  return (
    <svg viewBox="12 -72 134 122" aria-hidden className={className}>
      <Laptop
        screen={
          <>
            <rect x="24" y="16" width="16" height="12" rx="2.5" fill={PLUM} />
            <path d="M27.5 16v-3a4.5 4.5 0 0 1 9 0v3" stroke={PLUM} strokeWidth="2.5" fill="none" />
            <rect x="11" y="32" width="42" height="5" rx="2.5" fill={BERRY} />
          </>
        }
      />
    </svg>
  );
}

/* Kalpli yoklama listesi: gelenler işaretli */
export function AttendanceArt({ className }: ArtProps) {
  const row = (y: number, came: boolean) => (
    <g key={y}>
      <rect x="10" y={y} width="11" height="11" rx="2.5" fill={came ? LEAF_DARK : PAPER} stroke={LEAF_DARK} strokeWidth="2" />
      {came && <path d={`m12.5 ${y + 5.5} 2.5 3 4-5.5`} stroke={PAPER} strokeWidth="2" fill="none" />}
      <path d={`M28 ${y + 5.5}H56`} stroke={PLUM} strokeWidth="4" strokeLinecap="round" />
    </g>
  );
  return (
    <svg viewBox="-40 -104 146 162" aria-hidden className={className}>
      <polygon {...SHADOW} points={points([0, 0, 0], [82, 0, 0], [82, 26, 0], [0, 26, 0])} />
      <Box at={[0, 0, 0]} size={[72, 7, 96]} fill={PLUM_BOX} />
      <Face plane="front" from={[0, 7, 96]}>
        <rect x="4" y="7" width="64" height="85" rx="3" fill={PAPER} />
        <rect x="23" y="1" width="26" height="11" rx="4" fill="var(--color-butter)" />
        {row(21, true)}
        {row(40, true)}
        {row(59, false)}
      </Face>
      <g transform="translate(-4 16) scale(1.9)">
        <path d={HEART} fill={BERRY} />
        <path d="M-9-4C-9-7-7-8-5.5-8" stroke={PAPER} strokeWidth="1.8" strokeLinecap="round" fill="none" opacity=".7" />
      </g>
    </svg>
  );
}

/* Büyüteçle bulunan topluluk kartı */
export function DiscoverArt({ className }: ArtProps) {
  return (
    <svg viewBox="-38 -92 152 158" aria-hidden className={className}>
      <polygon {...SHADOW} points={points([0, 0, 0], [98, 0, 0], [98, 26, 0], [0, 26, 0])} />
      <Box at={[0, 0, 0]} size={[90, 7, 84]} fill={[mix("pink", 70, "berry"), "var(--color-pink)", mix("pink", 70, "berry")]} />
      <Face plane="front" from={[0, 7, 84]}>
        <rect x="5" y="5" width="80" height="74" rx="4" fill={PAPER} />
        <rect x="13" y="13" width="26" height="26" rx="7" fill="var(--color-lilac)" />
        <path d="M48 20H74M48 32H66M14 52H74M14 65H52" stroke={mix("lilac", 70, "plum")} strokeWidth="4.5" strokeLinecap="round" />
      </Face>
      <g transform="translate(26 -26)">
        <path d="m19 19 22 24" stroke={BERRY} strokeWidth="10" strokeLinecap="round" />
        <circle r="25" fill="var(--color-butter)" />
        <circle r="25" fill="none" stroke={PLUM} strokeWidth="6" />
        {/* Yeni topluluk: iki kişi */}
        <g fill={BERRY}>
          <circle cx="-7" cy="-6" r="5" />
          <path d="M-16 10a9 9 0 0 1 18 0Z" />
          <circle cx="9" cy="-3" r="4" />
          <path d="M4 10a7 7 0 0 1 13 0Z" opacity=".75" />
        </g>
      </g>
    </svg>
  );
}
