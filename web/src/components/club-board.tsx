"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { institution } from "@/config/institution";
import { placeText } from "@/lib/events";
import { formatDate, weekOf } from "@/lib/format";
import type { Category, Club, ClubSummary, ListedEvent } from "@/lib/types";
import { AboutIntro, OpenCommunityBand, StepsBand } from "./landing-sections";
import { Ribbon } from "./ribbon";
import { LoadError } from "./load-state";
import { useSession } from "./session";
import { ClubMark, Icon, MembershipPill, Skeleton, buttonClass, categoryTint, cx, tintBg } from "./ui";
import { useClubs } from "./use-clubs";
import { useToday, useUpcomingEvents } from "./use-events";
import { WaveHero } from "./wave";

// Kategori çiplerindeki çizgi ikonlar; sıra çiplerin sırasıdır.
const categoryIcons: Record<Category, string> = {
  Teknoloji: "M5 5h14v10H5zM2 19h20",
  "Spor ve doğa": "M3 19l6-11 4 7 2-3 6 7z",
  "Sanat ve kültür": "M4 8h4l2-3h4l2 3h4v11H4zM12 10a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 1 0 0-6.4",
  Kariyer: "M3 8h18v11H3zM9 8V5h6v3M3 13h18",
  "Sosyal sorumluluk": "M12 20s-8-4.9-8-10.4A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8 2.6C20 15.1 12 20 12 20z",
  Denizcilik: "M12 8v13M12 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5M4 13a8 8 0 0 0 16 0M8 11h8",
};
const allIcon = "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z";
const categories = Object.keys(categoryIcons) as Category[];

const FEATURED = 4;

/* Kalabalıktan aza; önce her kategorinin en kalabalık topluluğu gelir ki ilk kartlar çeşitli olsun. */
function featuredFirst(clubs: ClubSummary[]) {
  const sorted = [...clubs].sort((a, b) => b.members - a.members);
  const lead = sorted.filter((c, i) => sorted.findIndex((x) => x.category === c.category) === i);
  return [...lead, ...sorted.filter((c) => !lead.includes(c))];
}

/*
  Topluluk panosu: dalgalı başlık, ilgi alanına göre topluluk kartları, haftanın etkinlikleri.
  Ziyaretçinin ana sayfası (`landing`) sırayla şunu anlatır: burası ne, nasıl katılırım, hangi topluluklar var, bu hafta ne var;
  /topluluklar kısa başlıkla ve bütün topluluklarla açılır.
  Topluluklar ve etkinlikler backend'den okunur; `clubs` ve `events` yalnızca tasarım incelemesinin örnek verisidir.
*/
export function ClubBoard({
  clubs,
  events,
  landing,
  initialQuery = "",
}: {
  clubs: Club[];
  events: ListedEvent[];
  landing?: boolean;
  initialQuery?: string;
}) {
  const { loggedIn } = useSession();
  const { list, error, retry } = useClubs(clubs);
  const [q, setQ] = useState(initialQuery);
  const [cat, setCat] = useState<Category | null>(null);
  const [showAll, setShowAll] = useState(false);

  const upcoming = useUpcomingEvents(events);
  const today = useToday();
  const days = today ? weekOf(today) : [];

  const results = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase("tr");
    return featuredFirst(list ?? [])
      .filter((c) => !cat || c.category === cat)
      .filter((c) => !needle || `${c.name} ${c.category} ${c.summary}`.toLocaleLowerCase("tr").includes(needle));
  }, [list, q, cat]);

  // Ana sayfada, süzgeç yokken liste kısaltılıp açılabilir.
  const collapsible = landing && !cat && q.trim() === "" && results.length > FEATURED;
  const shortened = collapsible && !showAll;
  const shown = shortened ? results.slice(0, FEATURED) : results;

  const search = (
    <form
      role="search"
      className="mt-6 flex max-w-xl items-center gap-3 rounded-full border border-muted bg-surface py-1.5 pr-1.5 pl-5 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-berry"
      onSubmit={(e) => {
        e.preventDefault();
        document.getElementById("topluluk-listesi")?.scrollIntoView();
      }}
    >
      <Icon name="search" className="size-5 shrink-0 text-muted" />
      <input
        type="search"
        aria-label="Topluluk ara"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Topluluk adı ya da ilgi alanı"
        className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
      />
      <button type="submit" className={buttonClass("primary")}>
        Ara
      </button>
    </form>
  );

  return (
    <main>
      {landing ? (
        <WaveHero>
          <h1 className="max-w-2xl text-4xl leading-[1.04] font-semibold sm:text-6xl">
            Öğrenci toplulukları <br />
            tek yerde
          </h1>
          <p className="mt-5 max-w-[40ch] text-lg text-ink-2 sm:text-xl">
            {institution.name} topluluklarını ve etkinliklerini keşfet, ilgini çekene başvur.
          </p>
          {search}
        </WaveHero>
      ) : (
        <WaveHero compact>
          <h1 className="text-4xl leading-[1.06] font-semibold sm:text-5xl">Topluluklar</h1>
          <p className="mt-3 max-w-xl text-lg text-ink-2">
            {institution.shortName} öğrenci topluluklarına göz at. Topluluk sayfalarını görmek için hesap gerekmez.
          </p>
          {search}
        </WaveHero>
      )}

      {landing && (
        <>
          <AboutIntro />
          <div className="mt-12">
            <StepsBand />
          </div>
        </>
      )}

      <section id="topluluk-listesi" className={cx("mx-auto max-w-6xl px-5", landing ? "pt-8" : "pt-2 pb-20")}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          {landing ? (
            <div>
              <h2 className="text-3xl leading-tight font-semibold sm:text-4xl">İlgi alanına göre keşfet</h2>
              <p className="mt-1 text-ink-2">Topluluk sayfalarını ve etkinlikleri hesap açmadan görebilirsin.</p>
            </div>
          ) : (
            <h2 className="text-2xl font-semibold">İlgi alanları</h2>
          )}
          <p aria-live="polite" className="text-base font-semibold text-ink-2 tabular-nums">
            {list && `${results.length} topluluk`}
          </p>
        </div>

        <div role="group" aria-label="İlgi alanı" className="mt-6 flex flex-wrap gap-2">
          <Chip on={!cat} icon={allIcon} onClick={() => setCat(null)}>
            Hepsi
          </Chip>
          {categories.map((c) => (
            <Chip key={c} on={cat === c} icon={categoryIcons[c]} onClick={() => setCat(c)}>
              {c}
            </Chip>
          ))}
        </div>

        {error ? (
          <div className="mt-6">
            <LoadError title="Topluluklar yüklenemedi" error={error} onRetry={retry} />
          </div>
        ) : !list ? (
          <CardSkeletons />
        ) : list.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-field p-9 text-center">
            <p className="text-lg font-semibold">Henüz topluluk eklenmedi</p>
            <p className="mt-1 text-ink-2">Topluluklar açıldıkça burada görünecek.</p>
          </div>
        ) : shown.length > 0 ? (
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {shown.map((c) => (
              <li key={c.slug} className="min-w-0">
                <ClubCard
                  club={c}
                  next={upcoming.list && (upcoming.list.find((e) => e.club.slug === c.slug) ?? null)}
                  loggedIn={loggedIn}
                />
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-6 rounded-2xl border border-dashed border-field p-9 text-center">
            <p className="text-lg font-semibold">Aramana uyan topluluk bulamadık</p>
            <p className="mt-1 text-ink-2">Başka bir kelime dene ya da filtreleri kaldır.</p>
            <button
              type="button"
              onClick={() => {
                setQ("");
                setCat(null);
              }}
              className={cx(buttonClass("outline", "sm"), "mt-4")}
            >
              Filtreleri temizle
            </button>
          </div>
        )}

        {collapsible && (
          <p className="mt-7 text-center">
            <button
              type="button"
              aria-expanded={showAll}
              onClick={() => {
                // Liste kısalınca sayfa aşağıda kalmasın, listenin başına dönülür.
                if (showAll) document.getElementById("topluluk-listesi")?.scrollIntoView();
                setShowAll(!showAll);
              }}
              className={buttonClass("outline")}
            >
              {showAll ? "Daha az göster" : "Tüm toplulukları göster"}
            </button>
          </p>
        )}
      </section>

      {landing && (
        <div className="mt-14">
          <Ribbon />
        </div>
      )}

      {landing && (
        <>
          <WeekList
            events={today && upcoming.list ? upcoming.list.filter((e) => days.includes(e.date)) : undefined}
            error={upcoming.error}
            onRetry={upcoming.retry}
            clubs={list ?? []}
            className="pt-10"
          />
          <div className="mt-16">
            <OpenCommunityBand />
          </div>
        </>
      )}
    </main>
  );
}

function CardSkeletons() {
  return (
    <div role="status" aria-label="Topluluklar yükleniyor" className="mt-6 grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
      {Array.from({ length: FEATURED }, (_, i) => (
        <Skeleton key={i} className="h-24 w-full rounded-2xl sm:h-64" />
      ))}
    </div>
  );
}

/*
  Mobilde tek satırlık sıkı görünüm (işaret solda, tanıtım yazısı yok), sm ve üstünde kart.
  `next` null ise yaklaşan etkinlik yoktur; verilmemişse henüz bilinmiyordur ve satır yazılmaz.
*/
function ClubCard({ club, next, loggedIn }: { club: ClubSummary; next?: ListedEvent | null; loggedIn: boolean }) {
  const date = next && formatDate(next.date);
  return (
    <article className="relative flex h-full gap-4 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-berry sm:flex-col sm:gap-0 sm:p-5">
      {/* Renk yalnızca işarette: kart beyaz kalır, topluluk yine de rengiyle tanınır */}
      <ClubMark club={club} size="lg" />
      {loggedIn && (
        <div className="absolute top-5 right-5 max-sm:hidden">
          <MembershipPill status={club.membership} />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="text-lg leading-tight font-semibold text-balance sm:mt-4 sm:text-xl">
          <Link href={`/k/${club.slug}`} className="after:absolute after:inset-0 after:rounded-2xl">
            {club.name}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-muted tabular-nums">
          {club.category}, {club.members} üye
        </p>
        <p className="mt-3 mb-4 leading-snug text-ink-2 max-sm:hidden">{club.summary}</p>
        {loggedIn && club.membership !== "none" && (
          <div className="mt-2 sm:hidden">
            <MembershipPill status={club.membership} />
          </div>
        )}
        {next !== undefined && (
          <p
            className={cx(
              "flex items-start gap-2 text-sm max-sm:mt-2 sm:mt-auto sm:border-t sm:border-line-2 sm:pt-4",
              !next && "max-sm:hidden",
            )}
          >
            <Icon name="calendar" className="mt-0.5 size-4 shrink-0" />
            {next && date ? `${date.day} ${date.month}, ${next.title}` : "Yaklaşan etkinlik yok"}
          </p>
        )}
      </div>
    </article>
  );
}

function WeekList({
  events,
  error,
  onRetry,
  clubs,
  className,
}: {
  /** Okunana kadar boş */
  events?: ListedEvent[];
  error?: unknown;
  onRetry: () => void;
  clubs: ClubSummary[];
  className?: string;
}) {
  return (
    <section className={cx("mx-auto max-w-6xl px-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5">
        <h2 className="flex items-center gap-3.5 text-3xl leading-tight font-semibold sm:text-4xl">
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-berry text-on-accent">
            <Icon name="calendar" className="size-5.5" />
          </span>
          Bu hafta kampüste
        </h2>
        <Link href="/bu-hafta" className={buttonClass("outline", "sm")}>
          Tüm etkinlikler
        </Link>
      </div>
      {error ? (
        <LoadError title="Etkinlikler yüklenemedi" error={error} onRetry={onRetry} />
      ) : !events ? (
        <div role="status" aria-label="Etkinlikler yükleniyor">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="mt-3 h-24 w-full rounded-2xl" />
        </div>
      ) : events.length > 0 ? (
        <ul className="divide-y divide-line border-y border-line">
          {events.map((e) => {
            const category = clubs.find((c) => c.slug === e.club.slug)?.category;
            const d = formatDate(e.date);
            return (
              <li key={e.slug} className="group relative flex items-center gap-4 py-5 sm:gap-6">
                <time dateTime={e.date} className="w-20 shrink-0 text-center">
                  <span className="block font-display text-3xl leading-none font-semibold text-berry tabular-nums">
                    {d.day}
                  </span>
                  <span className="mt-1.5 block text-sm font-semibold">{d.weekday}</span>
                </time>
                <div className="min-w-0 flex-1">
                  <h3 className="text-xl leading-tight font-semibold">
                    <Link
                      href={`/e/${e.slug}`}
                      className="transition-colors group-hover:text-berry after:absolute after:inset-0"
                    >
                      {e.title}
                    </Link>
                  </h3>
                  <p className="mt-1.5 flex flex-wrap gap-x-4.5 gap-y-1 text-base text-ink-2">
                    <Fact icon="users">{e.club.short}</Fact>
                    {/* Üyelere özel etkinliğin yeri bu listede hiç yazmaz; üye etkinlik sayfasında görür */}
                    <Fact icon="pin">{placeText(e.membersOnly ? { online: e.online } : e)}</Fact>
                    <Fact icon="clock">{e.start}</Fact>
                  </p>
                </div>
                {category && (
                  <span
                    className={cx(
                      "shrink-0 rounded-full px-3 py-1 text-sm font-semibold max-md:hidden",
                      tintBg[categoryTint[category]],
                    )}
                  >
                    {category}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="border-y border-line py-8 text-ink-2">
          Bu hafta için kalan etkinlik yok. Sonraki haftalara etkinlik sayfasından bakabilirsin.
        </p>
      )}
    </section>
  );
}

function Fact({ icon, children }: { icon: "users" | "pin" | "clock"; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon name={icon} className="size-4 shrink-0" />
      {children}
    </span>
  );
}

function Chip({
  on,
  icon,
  onClick,
  children,
}: {
  on: boolean;
  icon: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cx(
        "inline-flex h-11 items-center gap-2 rounded-full border px-4 text-base font-medium transition-[background-color,border-color,transform] active:scale-[0.97]",
        on ? "border-ink bg-ink text-on-accent" : "border-line bg-surface hover:border-ink-2",
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-4"
        aria-hidden
      >
        <path d={icon} />
      </svg>
      {children}
    </button>
  );
}

/* /topluluklar?q=...: üst menüdeki aramadan gelen sözcükle açılır */
export function SearchedClubBoard(props: { clubs: Club[]; events: ListedEvent[] }) {
  const q = useSearchParams().get("q") ?? "";
  return <ClubBoard key={q} {...props} initialQuery={q} />;
}
