"use client";

import { useId, useState, type CSSProperties } from "react";
import { BERRY, Box, Face, INK, LEAF_DARK, PAPER, PLUM, PLUM_BOX, PLUM_DARK, SHADOW, at, mix, points, type Fill } from "./iso";
import m from "./feature-scenes.module.css";

/*
  "Neler yapabilirsin" sahneleri. Hareketler feature-scenes.module.css'te; `SceneFrame` oynatır.
  Çizimin kendisi (animasyonsuz) her zaman tamamlanmış hâldir. Süstür, ekran okuyucudan gizlidir.
*/
type ArtProps = { className?: string };

const LILAC_LINE = mix("lilac", 80, "plum");
const SHEET_FRONT = mix("lilac", 80, "paper");
const SHEET_SIDE = mix("lilac", 92, "plum");
const step = (i: number) => ({ "--i": i }) as CSSProperties;

/* Sahneyi oynatan çerçeve: `play` kapalıyken tamamlanmış resim görünür */
export function SceneFrame({ play, children }: { play: boolean; children: React.ReactNode }) {
  return <div className={play ? `${m.play} size-full` : "size-full"}>{children}</div>;
}

/* Kâğıt gelir, kaşe onaylar, onaylanan kâğıt yığının üstüne konur */
export function ApplicationsArt({ className }: ArtProps) {
  const [sx, sy] = at(170, 190, 0);
  return (
    <svg viewBox="-104 -60 366 266" aria-hidden className={className}>
      <polygon {...SHADOW} points={points([4, -4, 0], [152, -4, 0], [152, 112, 0], [4, 112, 0])} />
      <Box at={[0, 0, 0]} size={[144, 110, 12]} fill={PLUM_BOX} />
      <Box at={[9, 9, 12]} size={[126, 92, 22]} fill={[PAPER, SHEET_FRONT, SHEET_SIDE]} />
      <Face plane="front" from={[9, 101, 34]}>
        <path d="M0 5.5H126M0 11H126M0 16.5H126" stroke={LILAC_LINE} />
      </Face>
      <Face plane="top" from={[9, 9, 34]}>
        <ApplicationForm />
      </Face>

      {/* Kaşe altlığı */}
      <polygon {...SHADOW} points={points([166, 8, 0], [306, 8, 0], [306, 114, 0], [166, 114, 0])} />
      <Box at={[160, 6, 0]} size={[142, 108, 3]} fill={["var(--color-pink)", mix("pink", 80, "berry"), mix("pink", 65, "berry")]} />

      <g className={m.sheet}>
        <Box at={[9, 9, 34]} size={[126, 92, 2]} fill={[PAPER, SHEET_FRONT, SHEET_SIDE]} />
        <Face plane="top" from={[9, 9, 36]}>
          <ApplicationForm />
          <g className={m.approved}>
            <g transform="translate(96 74) rotate(-12)" fill="none" stroke={LEAF_DARK} strokeWidth="3.5">
              <circle r="13" />
              <path d="m-6 0 4 4.5 8-9" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </g>
        </Face>
      </g>

      <g transform={`translate(${sx} ${sy})`}>
        <ellipse {...SHADOW} cx="9" cy="3" rx="36" ry="14" className={m.stampShadow} />
        <g className={m.stamp}>
          <path d="M-30-14V-3A30 14 0 0 0 30-3V-14Z" fill="var(--color-berry-dark)" />
          <ellipse cy="-14" rx="30" ry="14" fill={BERRY} />
          <path d="M-12-15C-5-26-7-34-6-42H6C7-34 5-26 12-15A12 5 0 0 1-12-15Z" fill={PLUM} />
          <ellipse cy="-52" rx="16" ry="15" fill={PLUM} />
          <ellipse cx="-5" cy="-58" rx="4" ry="3" fill={PAPER} opacity=".4" />
        </g>
      </g>
    </svg>
  );
}

function ApplicationForm() {
  return (
    <>
      <rect x=".75" y=".75" width="124.5" height="90.5" fill="none" stroke={LILAC_LINE} strokeWidth="1.5" />
      <circle cx="24" cy="24" r="13" fill="var(--color-pink)" />
      <circle cx="24" cy="20" r="4.5" fill={PLUM} />
      <path d="M15.5 31a8.5 7 0 0 1 17 0Z" fill={PLUM} />
      <path d="M46 19H104M46 29H84" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <path d="M14 52H112M14 63H74M14 74H62" stroke={LILAC_LINE} strokeWidth="4" strokeLinecap="round" />
    </>
  );
}

// Bildirimler: beşli desen iki kez çizilir, liste bir desen boyu kayınca başa döner ve ek yeri görünmez.
const NOTIFICATIONS = ["pink", "butter", "mint", "coral", "lilac"] as const;

/* Telefona art arda bildirim gelir, her gelişte zil çalar */
export function PhoneArt({ className }: ArtProps) {
  // Sahne sayfada iki kez çizilir (dar ve geniş ekran); kırpma kimliği her birinde ayrı olmalı.
  const clip = useId();
  const [bx, by] = at(206, 60, 0);
  return (
    <svg viewBox="-112 -188 292 342" aria-hidden className={className}>
      <clipPath id={clip}>
        <rect x="6" y="24" width="84" height="144" rx="7" />
      </clipPath>
      <polygon {...SHADOW} points={points([0, 0, 0], [112, 0, 0], [112, 40, 0], [0, 40, 0])} />
      <Box at={[0, 0, 0]} size={[96, 12, 176]} fill={PLUM_BOX} />
      <Face plane="front" from={[0, 12, 176]}>
        <rect x="6" y="8" width="84" height="160" rx="7" fill={PAPER} />
        <rect x="36" y="13" width="24" height="4" rx="2" fill={PLUM} />
        <g clipPath={`url(#${clip})`}>
          <g className={m.feed}>
            {[...NOTIFICATIONS, ...NOTIFICATIONS].map((tint, i) => (
              <g key={i} transform={`translate(11 ${27 + i * 30})`}>
                <rect width="74" height="25" rx="6" fill={`var(--color-${tint})`} />
                <circle cx="13" cy="12.5" r="6" fill={i % 5 === 0 || i % 5 === 3 ? BERRY : PLUM} />
                <path d={i % 2 ? "M26 9H58M26 17H48" : "M26 9H64M26 17H52"} stroke={PLUM} strokeWidth="3" strokeLinecap="round" />
              </g>
            ))}
          </g>
        </g>
      </Face>

      {/* Etkinlik değişikliği */}
      <Bubble i={0} from={[-34, 64, 128]} fill={BERRY} edge="var(--color-berry-dark)">
        <path d="M14 16H66M14 28H48" stroke={PAPER} strokeWidth="4.5" strokeLinecap="round" />
      </Bubble>
      {/* Yeni tarih */}
      <Bubble i={1} from={[112, 20, 178]} fill="var(--color-butter)" edge={mix("butter", 72, "plum")}>
        <rect x="13" y="14" width="18" height="17" rx="3" fill={PLUM} />
        <path d="M13 20H31" stroke={PAPER} strokeWidth="2" />
        <path d="M40 17H68M40 28H58" stroke={PLUM} strokeWidth="4.5" strokeLinecap="round" />
      </Bubble>
      {/* Başvuru kabul edildi */}
      <Bubble i={2} from={[14, 100, 84]} fill="var(--color-lilac)" edge={mix("lilac", 72, "plum")}>
        <path d="m13 23 6 7 11-14" stroke={LEAF_DARK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M38 17H68M38 28H58" stroke={PLUM} strokeWidth="4.5" strokeLinecap="round" />
      </Bubble>

      <g transform={`translate(${bx} ${by})`}>
        <ellipse {...SHADOW} cx="4" cy="4" rx="34" ry="10" />
        {/* Tepesinden sallanır: içerik tepe noktasına göre çizilir */}
        <g transform="translate(0 -76)">
          <g className={m.bell}>
            <g className={m.clapper}>
              <ellipse cy="68" rx="8" ry="7" fill={PLUM} />
            </g>
            <g transform="translate(0 73)">
              <path d="M-32-10C-22-20-23-34-21-46C-18-62-9-68 0-68C9-68 18-62 21-46C23-34 22-20 32-10A32 9 0 0 1-32-10Z" fill={mix("butter", 70, "left")} />
              <path d="M8-67C15-64 19-57 21-46C23-34 22-20 32-10A32 9 0 0 1 14-2.5C15-24 15-48 8-67Z" fill={mix("butter", 52, "left")} />
              <circle cy="-71" r="5" fill={PLUM} />
            </g>
          </g>
          <path
            className={m.ring}
            d="M-34 14Q-44 28-42 44M34 14Q44 28 42 44"
            stroke={BERRY}
            strokeWidth="4.5"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      </g>
    </svg>
  );
}

function Bubble({
  i,
  from: [x, y, z],
  fill,
  edge,
  children,
}: {
  i: number;
  from: [number, number, number];
  fill: string;
  edge: string;
  children: React.ReactNode;
}) {
  const shape = "M8 0H74a8 8 0 0 1 8 8V36a8 8 0 0 1-8 8H30L18 56V44H8a8 8 0 0 1-8-8V8A8 8 0 0 1 8 0Z";
  return (
    <g className={m.bubble} style={step(i)}>
      <Face plane="front" from={[x, y - 7, z]}>
        <path d={shape} fill={edge} />
      </Face>
      <Face plane="front" from={[x, y, z]}>
        <path d={shape} fill={fill} />
        {children}
      </Face>
    </g>
  );
}

/* İlan panosu ve megafon: biri herkese, biri yalnızca üyelere açık iki duyuru */
export function BoardArt({ className }: ArtProps) {
  const [mx, my] = at(96, 176, 0);
  return (
    <svg viewBox="-150 -150 350 310" aria-hidden className={className}>
      <polygon {...SHADOW} points={points([4, -8, 0], [196, -8, 0], [196, 34, 0], [4, 34, 0])} />
      <Box at={[10, 0, 0]} size={[8, 8, 60]} fill={PLUM_BOX} />
      <Box at={[168, 0, 0]} size={[8, 8, 60]} fill={PLUM_BOX} />
      <Box at={[0, 0, 44]} size={[186, 9, 108]} fill={[PLUM, mix("sand", 88, "plum"), PLUM_DARK]} />
      <Face plane="front" from={[0, 9, 152]}>
        <rect x="5" y="5" width="176" height="98" fill="var(--color-sand)" />
        <g transform="rotate(-3 50 50)">
          <rect x="16" y="16" width="70" height="74" rx="4" fill={PAPER} />
          <rect x="25" y="28" width="52" height="22" rx="4" fill="var(--color-pink)" />
          <path d="M27 62H74M27 75H58" stroke={PLUM} strokeWidth="5" strokeLinecap="round" />
          <circle cx="51" cy="19" r="4" fill={BERRY} />
        </g>
        <g transform="rotate(3 134 50)">
          <rect x="102" y="16" width="66" height="74" rx="4" fill="var(--color-lilac)" />
          <rect x="124" y="39" width="22" height="17" rx="3.5" fill={PLUM} />
          <path d="M128.5 39v-5a6.5 6.5 0 0 1 13 0v5" stroke={PLUM} strokeWidth="3.5" fill="none" />
          <path d="M116 72H154" stroke={PLUM} strokeWidth="5" strokeLinecap="round" />
          <circle cx="135" cy="19" r="4" fill={BERRY} />
        </g>
      </Face>
      <ellipse {...SHADOW} cx={mx + 6} cy={my + 4} rx="56" ry="15" />
      <g transform={`translate(${mx} ${my - 42}) rotate(-16)`}>
        <g className={m.megaphone}>
        <path d="M-22 12h16l6 30a7 7 0 0 1-7 8h-3a7 7 0 0 1-7-6Z" fill={PLUM_DARK} />
        <rect x="-44" y="-17" width="34" height="34" rx="9" fill={PLUM} />
        <path d="M-14-17 44-44V44L-14 17Z" fill={BERRY} />
        <path d="M-14 4 44 14V44L-14 17Z" fill="var(--color-berry-dark)" />
        <ellipse cx="44" rx="13" ry="44" fill={mix("berry", 45, "pink")} />
        <ellipse cx="45" rx="7" ry="27" fill={PLUM} />
        </g>
        {/* Ses dalgaları: aynı merkezli üç yay */}
        {[0, 1, 2].map((i) => {
          const rad = 74 + i * 21;
          const x = rad * Math.cos(Math.PI / 6);
          return (
            <path
              key={i}
              className={m.wave}
              style={step(i)}
              d={`M${x.toFixed(1)} ${-rad / 2}A${rad} ${rad} 0 0 1 ${x.toFixed(1)} ${rad / 2}`}
              stroke={BERRY}
              strokeWidth="6"
              strokeLinecap="round"
              fill="none"
            />
          );
        })}
      </g>
    </svg>
  );
}

// Biletlerin günleri: her bilet kendi renginin gününü işaretler.
const EVENT_DAYS = [
  { day: 8, tint: "butter" },
  { day: 12, tint: "coral" },
] as const;
const dayAt = (d: number) => ({ x: 13 + (d % 5) * 28, y: 46 + Math.floor(d / 5) * 25 });

/* Bilet yırtılır, günü takvimde işaretlenir; sonra sıra ikinci bilete gelir */
export function CalendarArt({ className }: ArtProps) {
  const days = Array.from({ length: 20 }, (_, i) => i);
  return (
    <svg viewBox="-130 -170 320 360" aria-hidden className={className}>
      <polygon {...SHADOW} points={points([0, 0, 0], [178, 0, 0], [178, 46, 0], [0, 46, 0])} />
      <Box at={[0, 0, 0]} size={[160, 18, 150]} fill={["var(--color-berry-dark)", PAPER, mix("pink", 80, "plum")]} />
      <Face plane="front" from={[0, 18, 150]}>
        <path d="M0 0H160V34H0Z" fill={BERRY} />
        <path d="M54 18H106" stroke={PAPER} strokeWidth="7" strokeLinecap="round" />
        <path d="M.75 34V149.25H159" stroke={LILAC_LINE} strokeWidth="1.5" fill="none" />
        {days.map((d) => {
          const tint = EVENT_DAYS.find((e) => e.day === d)?.tint ?? "line-2";
          return <rect key={d} {...dayAt(d)} width="21" height="18" rx="4" fill={`var(--color-${tint})`} />;
        })}
        {EVENT_DAYS.map(({ day }, i) => {
          const { x, y } = dayAt(day);
          return (
            <g key={day} transform={`translate(${x + 10.5} ${y + 9})`}>
              <g className={m.day} data-turn={i + 1}>
                <rect x="-10.5" y="-9" width="21" height="18" rx="4" fill={BERRY} />
                <path d="m-5 0 4 5 7-9" stroke={PAPER} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </g>
            </g>
          );
        })}
      </Face>
      {[28, 62, 96, 130].map((x) => {
        const [rx, ry] = at(x, 9, 150);
        return <path key={x} d={`M${rx - 5} ${ry + 5}V${ry - 8}a5 5 0 0 1 10 0V${ry + 2}`} stroke={PLUM} strokeWidth="4" fill="none" />;
      })}
      <Ticket x={14} y={72} tint="butter" turn={1} />
      <Ticket x={62} y={134} tint="coral" turn={2} />
    </svg>
  );
}

// Bilet iki parçadır; koçan (sağdaki parça) tırtıklı çizgiden kopar.
const TICKET_TEAR = [67, 73, 67, 73, 67, 73, 67, 73, 70];
const TICKET_BODY = `M6 0H70${TICKET_TEAR.map((x, i) => `L${x} ${3 + i * 5.5}`).join("")}V50H6a6 6 0 0 1-6-6V33a8 8 0 0 0 0-16V6A6 6 0 0 1 6 0Z`;
const TICKET_STUB = `M70 0H94a6 6 0 0 1 6 6V17a8 8 0 0 0 0 16V44a6 6 0 0 1-6 6H70${[...TICKET_TEAR]
  .map((x, i) => `L${x} ${3 + i * 5.5}`)
  .reverse()
  .join("")}Z`;

function Ticket({ x, y, tint, turn }: { x: number; y: number; tint: "butter" | "coral"; turn: 1 | 2 }) {
  const edge = mix(tint, 70, "plum");
  const fill = `var(--color-${tint})`;
  return (
    <>
      <Face plane="top" from={[x, y, 0]}>
        <path d={TICKET_BODY} fill={edge} />
        <g className={m.stub} data-turn={turn}>
          <path d={TICKET_STUB} fill={edge} />
        </g>
      </Face>
      <Face plane="top" from={[x, y, 5]}>
        <path d={TICKET_BODY} fill={fill} />
        <path d="M18 18H54M18 32H42" stroke={PLUM} strokeWidth="5" strokeLinecap="round" />
        <g className={m.stub} data-turn={turn}>
          <path d={TICKET_STUB} fill={fill} />
          <circle cx="85" cy="25" r="6" fill={BERRY} />
        </g>
      </Face>
    </>
  );
}

// Uydurma baş harfler; tura göre rastgele seçilir.
const INITIALS = "DA MY ST EK BŞ CÖ AD EY ZT KB NÇ HU GS İA TD RK ÜS FG LB PY SÖ VT MÇ ŞK".split(" ");
const FIRST_CALL = ["DA", "MY", "ST", "EK", "BŞ", "CÖ", "AD", "EY"].map((name, i) => ({ name, here: i !== 2 && i !== 5 }));

/* Tahtada yoklama alınır: baş harf yazılır, tik ya da çarpı konur, gelenin sandalyesi renklenir */
export function HallArt({ className }: ArtProps) {
  const [people, setPeople] = useState(FIRST_CALL);
  const wood = mix("sand", 80, "left");

  // Satır görünmezken (turunun başında) yeni biri gelir; tahtada aynı baş harf iki kez yazmaz.
  const callNext = (i: number) =>
    setPeople((list) => {
      const free = INITIALS.filter((n) => !list.some((p) => p.name === n));
      const next = { name: free[Math.floor(Math.random() * free.length)], here: Math.random() < 0.7 };
      return list.map((p, j) => (j === i ? next : p));
    });

  return (
    <svg viewBox="-165 -124 345 325" aria-hidden className={className}>
      <Box at={[0, 0, -8]} size={[196, 184, 8]} fill={["var(--color-sand)", wood, mix("sand", 72, "plum")]} />
      <Box at={[34, 8, 0]} size={[5, 5, 30]} fill={PLUM_BOX} />
      <Box at={[167, 8, 0]} size={[5, 5, 30]} fill={PLUM_BOX} />
      <Box at={[26, 8, 26]} size={[154, 5, 106]} fill={PLUM_BOX} />
      <Face plane="front" from={[26, 13, 132]}>
        <rect x="5" y="5" width="144" height="96" rx="2" fill={PAPER} />
        <path d="M77 15V91" stroke="var(--color-line)" strokeWidth="2" />
        {people.map((p, i) => (
          <g key={i} transform={`translate(${i < 4 ? 14 : 86} ${24 + (i % 4) * 22})`}>
            <g className={m.person} style={step(i)} onAnimationIteration={() => callNext(i)}>
              <text y="4" fill={INK} className="font-display text-base font-semibold">
                {p.name}
              </text>
            </g>
            <g transform="translate(45 -2)">
              <g className={m.mark} style={step(i)} fill="none" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                {p.here ? <path d="m-6 0 4 5 8-10" stroke={LEAF_DARK} /> : <path d="m-5-5 10 10M5-5-5 5" stroke={BERRY} />}
              </g>
            </g>
          </g>
        ))}
      </Face>
      {people.map((p, i) => {
        const x = 22 + (i % 4) * 42;
        const y = 70 + Math.floor(i / 4) * 60;
        return (
          <g key={i}>
            {[[0, 0], [23, 0], [0, 23], [23, 23]].map(([lx, ly]) => (
              <Box key={`${lx}-${ly}`} at={[x + lx, y + ly, 0]} size={[3, 3, ly ? 34 : 14]} fill={PLUM_BOX} />
            ))}
            <Seat x={x} y={y} fill={[PAPER, "var(--color-soft)", mix("pink", 80, "plum")]} />
            {/* Grup hep çizilir: gelen/gelmeyen değişince yeniden eklenseydi animasyonu satırından geri kalırdı */}
            <g className={m.seat} style={step(i)}>
              {p.here && <Seat x={x} y={y} fill={[mix("berry", 78, "pink"), BERRY, "var(--color-berry-dark)"]} />}
            </g>
          </g>
        );
      })}
    </svg>
  );
}

function Seat({ x, y, fill }: { x: number; y: number; fill: Fill }) {
  return (
    <>
      <Box at={[x, y, 14]} size={[26, 24, 4]} fill={fill} />
      <Box at={[x, y + 23, 25]} size={[26, 3, 15]} fill={fill} />
    </>
  );
}
