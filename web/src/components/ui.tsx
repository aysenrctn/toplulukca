import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { Category, Club, Event, Membership, Tint } from "@/lib/types";
import { formatDate, spotsLeft } from "@/lib/format";

export const tintBg: Record<Tint, string> = {
  pink: "bg-pink",
  peach: "bg-peach",
  sage: "bg-sage",
  butter: "bg-butter",
  lilac: "bg-lilac",
  coral: "bg-coral",
  mint: "bg-mint",
  sand: "bg-sand",
};

/* Her kategorinin kendi pastel bloğu */
export const categoryTint: Record<Category, Tint> = {
  Teknoloji: "lilac",
  "Sanat ve kültür": "peach",
  "Spor ve doğa": "sage",
  "Sosyal sorumluluk": "coral",
  Kariyer: "butter",
  Denizcilik: "mint",
};

export function cx(...c: (string | false | undefined | null)[]) {
  return c.filter(Boolean).join(" ");
}

/*
  Topluluk işareti: topluluğun rengi ve baş harfleri, her sayfada aynı. Renkli zeminin üstünde (`onTint`) kutusu beyazdır.
  Logo yüklenebilir olunca baş harflerin yerine burada gösterilecek.
*/
export function ClubMark({
  club,
  size = "md",
  onTint,
}: {
  club: Pick<Club, "initials" | "tint">;
  size?: "sm" | "md" | "lg" | "xl";
  onTint?: boolean;
}) {
  const s = {
    sm: "size-8 rounded-lg text-xs",
    md: "size-10 rounded-xl text-sm",
    lg: "size-16 rounded-2xl text-xl",
    xl: "size-24 rounded-3xl text-3xl sm:size-28 sm:text-4xl",
  }[size];
  return (
    <span
      aria-hidden
      className={cx(
        "inline-grid shrink-0 place-items-center font-display font-semibold text-ink",
        onTint ? "bg-surface" : tintBg[club.tint],
        s,
      )}
    >
      {club.initials}
    </span>
  );
}

/* Takvim yaprağı gibi tarih */
export function DateLeaf({ iso, muted }: { iso: string; muted?: boolean }) {
  const f = formatDate(iso);
  return (
    <span
      className={cx(
        "flex w-12 shrink-0 flex-col overflow-hidden rounded-lg border border-line bg-surface text-center",
        muted && "opacity-60",
      )}
    >
      <span className="border-b border-line-2 bg-soft pt-0.5 pb-px text-xs font-medium text-berry">
        {f.monthShort}
      </span>
      <span className="font-display text-lg leading-8 font-medium tabular-nums">{f.day}</span>
    </span>
  );
}

type Tone = "ok" | "wait" | "no" | "lead" | "left" | "plain";
const toneClass: Record<Tone, string> = {
  ok: "bg-ok-soft text-ok",
  wait: "bg-wait-soft text-wait",
  no: "bg-no-soft text-no",
  lead: "bg-lead-soft text-lead",
  left: "bg-left-soft text-left",
  plain: "bg-line-2 text-ink-2",
};

export function Pill({ tone = "plain", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium whitespace-nowrap",
        toneClass[tone],
      )}
    >
      {children}
    </span>
  );
}

export const membershipLabel: Record<Membership, { text: string; tone: Tone } | null> = {
  none: null,
  pending: { text: "Başvurun bekliyor", tone: "wait" },
  member: { text: "Üyesin", tone: "ok" },
  rejected: { text: "Başvurun olumsuz", tone: "no" },
  admin: { text: "Yöneticisin", tone: "lead" },
};

export function MembershipPill({ status }: { status: Membership }) {
  const m = membershipLabel[status];
  return m ? <Pill tone={m.tone}>{m.text}</Pill> : null;
}

/* Etkinliğin kapasite / kayıt durumu, tek rozet */
export function EventPill({ event }: { event: Event }) {
  if (event.cancelled) return <Pill tone="no">İptal edildi</Pill>;
  if (event.registration === "registered") return <Pill tone="ok">Kayıtlısın</Pill>;
  const left = spotsLeft(event);
  if (left === 0) return <Pill>Doldu</Pill>;
  if (left !== undefined && left <= 5) return <Pill tone="left">{left} yer kaldı</Pill>;
  if (event.membersOnly) return <Pill>Üyelere özel</Pill>;
  return null;
}

type BtnVariant = "primary" | "dark" | "outline" | "ghost";
const btnClass: Record<BtnVariant, string> = {
  primary: "bg-berry text-on-accent hover:bg-berry-dark",
  dark: "bg-ink text-on-accent hover:bg-ink-2",
  outline: "border border-field bg-surface text-ink hover:border-ink-2",
  ghost: "text-ink-2 hover:bg-line-2",
};

export function buttonClass(variant: BtnVariant = "outline", size: "sm" | "md" | "lg" = "md") {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-[background-color,border-color,transform] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100",
    btnClass[variant],
    size === "sm" && "h-9 px-4 text-sm",
    size === "md" && "h-11 px-5 text-base",
    size === "lg" && "h-12 px-7 text-base",
  );
}

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: BtnVariant; size?: "sm" | "md" | "lg" }) {
  return <Link {...props} className={cx(buttonClass(variant, size), className)} />;
}

/* Küçük çizgi ikonlar (emoji yok) */
const paths = {
  pin: "M12 21s-6-5.6-6-11a6 6 0 1 1 12 0c0 5.4-6 11-6 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v4.5l3 2",
  users: "M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM21 19v-1a4 4 0 0 0-3-3.9M15.5 4.6a3 3 0 0 1 0 5.8",
  user: "M12 11.5a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5ZM5 20v-.5a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v.5",
  mail: "M4 6h16v12H4zM4.5 7l7.5 6 7.5-6",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  bell: "M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Zm4 4a2 2 0 0 0 4 0",
  arrow: "M5 12h14m-5-5 5 5-5 5",
  back: "M19 12H5m5-5-5 5 5 5",
  search: "m20 20-4.5-4.5M11 17a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4m8-4v4",
  bag: "M5 8h14l-1 12H6L5 8Zm4 0V6a3 3 0 0 1 6 0v2",
  close: "M6 6l12 12M18 6 6 18",
  check: "m5 12.5 4.5 4.5L19 7",
};

export function Icon({ name, className = "size-4" }: { name: keyof typeof paths; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d={paths[name]} />
    </svg>
  );
}

/* Yükleniyor iskeleti: gerçek içeriğin şeklini taklit eder (dönen çember yok) */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cx("block animate-pulse rounded-xl bg-line-2", className)} />;
}
