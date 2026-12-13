"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { institution } from "@/config/institution";
import type { Category, Club, Event } from "@/lib/types";
import { TODAY } from "@/mocks/today";
import { useSession } from "./session";
import {
  ClubMark,
  DateLeaf,
  EventPill,
  Icon,
  MembershipPill,
  buttonClass,
  categoryTint,
  cx,
  tintBg,
} from "./ui";

const categories: Category[] = [
  "Teknoloji",
  "Sanat ve kültür",
  "Spor ve doğa",
  "Sosyal sorumluluk",
  "Kariyer",
  "Denizcilik",
];

/*
  Kulüp panosu: filtre yokken kategori kutuları (Bento ızgara), filtre veya arama varsa düz liste.
  Ziyaretçinin ilk gördüğü sayfa ve /kulupler aynı bileşeni kullanır.
*/
export function ClubBoard({ clubs, weekEvents }: { clubs: Club[]; weekEvents: Event[] }) {
  const { loggedIn } = useSession();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Category | null>(null);

  const filtering = q.trim() !== "" || cat !== null;
  const results = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase("tr");
    return clubs
      .filter((c) => !cat || c.category === cat)
      .filter((c) => !needle || `${c.name} ${c.summary}`.toLocaleLowerCase("tr").includes(needle))
      .sort((a, b) => a.name.localeCompare(b.name, "tr"));
  }, [clubs, q, cat]);

  // Kategorileri kulüp sayısına göre sırala: en kalabalık kutu en geniş yeri alır.
  const groups = categories
    .map((c) => ({ name: c, clubs: clubs.filter((x) => x.category === c).sort((a, b) => b.members - a.members) }))
    .sort((a, b) => b.clubs.length - a.clubs.length);

  const status = (c: Club) =>
    loggedIn && c.membership !== "none" ? <MembershipPill status={c.membership} /> : null;

  const clear = () => {
    setQ("");
    setCat(null);
  };

  return (
    <main className="mx-auto max-w-6xl px-4 pt-6 pb-20 sm:px-5 sm:pt-8">
      {/* Renk bloğu: başlık, arama, filtre */}
      <section className="rounded-3xl bg-pink px-5 pt-10 pb-8 text-center sm:px-10 sm:pt-14 sm:pb-10">
        <h1 className="mx-auto max-w-2xl text-4xl leading-[1.05] font-medium sm:text-6xl">
          {clubs.length} öğrenci kulübü, tek yerde
        </h1>
        <p className="mt-4 text-ink-2 sm:text-lg">
          {institution.name} kulüplerini incele, ilgini çekene başvur.
        </p>

        <label className="mx-auto mt-8 flex h-14 max-w-xl items-center gap-3 rounded-full border border-muted bg-surface px-5 shadow-soft focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-berry">
          <Icon name="search" className="size-5 text-muted" />
          <span className="sr-only">Kulüp ara</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Kulüp adı ya da ilgi alanı"
            className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              className="h-9 rounded-full px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-line-2"
            >
              Temizle
            </button>
          )}
        </label>

        <div className="mt-5 flex flex-wrap justify-center gap-2" role="group" aria-label="Kategori filtresi">
          <Chip on={!cat} onClick={() => setCat(null)}>
            Hepsi
          </Chip>
          {categories.map((c) => (
            <Chip key={c} on={cat === c} onClick={() => setCat(cat === c ? null : c)}>
              {c}
              <span className={cx("ml-1.5 tabular-nums", cat === c ? "text-on-accent/80" : "text-muted")}>
                {clubs.filter((x) => x.category === c).length}
              </span>
            </Chip>
          ))}
        </div>
      </section>

      {!filtering ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* 3 sütunlu ızgara: [geniş kategori][hafta]/[kat][kat][hafta]/[kat][kat][kat] */}
          {groups.map((g, i) => [
            <CategoryCard
              key={g.name}
              name={g.name}
              clubs={g.clubs}
              wide={i === 0}
              index={i === 0 ? 0 : i + 1}
              onOpen={() => setCat(g.name)}
              status={status}
            />,
            i === 0 && <WeekBox key="week" events={weekEvents} />,
          ])}
        </div>
      ) : (
        <div className="mx-auto mt-8 max-w-4xl">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted" aria-live="polite">
              {cat ? `${cat}: ${results.length} kulüp` : `${results.length} kulüp bulundu`}
            </p>
            <button type="button" onClick={clear} className={buttonClass("ghost", "sm")}>
              Tüm kategoriler
            </button>
          </div>
          <ul className="mt-3 divide-y divide-line-2 overflow-hidden rounded-2xl border border-line">
            {results.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/k/${c.slug}`}
                  className="flex items-center gap-4 px-5 py-4 transition-[color,background-color,border-color] hover:bg-soft sm:px-6"
                >
                  <ClubMark club={c} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg leading-tight font-semibold">{c.name}</p>
                    <p className="mt-1 text-sm text-ink-2">{c.summary}</p>
                    <p className="mt-1 text-xs text-muted">
                      {c.category}, {c.members} üye
                    </p>
                  </div>
                  <div className="hidden shrink-0 sm:block">
                    {status(c) ?? <span className={buttonClass("outline", "sm")}>İncele</span>}
                  </div>
                </Link>
              </li>
            ))}
            {!results.length && (
              <li className="px-6 py-12 text-center">
                <p className="font-semibold">Aramana uyan kulüp bulamadık</p>
                <p className="mt-1 text-sm text-muted">Başka bir kelime dene ya da filtreleri kaldır.</p>
                <button type="button" onClick={clear} className={cx(buttonClass("outline", "sm"), "mt-4")}>
                  Filtreleri temizle
                </button>
              </li>
            )}
          </ul>
        </div>
      )}
    </main>
  );
}

function CategoryCard({
  name,
  clubs,
  wide,
  index,
  onOpen,
  status,
}: {
  name: Category;
  clubs: Club[];
  wide: boolean;
  index: number;
  onOpen: () => void;
  status: (c: Club) => React.ReactNode;
}) {
  const shown = clubs.slice(0, wide ? 4 : 3);
  return (
    <section
      style={{ "--i": index } as React.CSSProperties}
      className={cx(
        "stagger min-w-0 rounded-2xl border border-line bg-surface",
        wide && "md:col-span-2",
      )}
    >
      {/* Kategori rengi yalnızca başlığın yanındaki küçük karede; renk kulüp işaretlerinde kalır */}
      <div className="flex items-center justify-between gap-3 border-b border-line-2 px-5 py-4">
        <h2 className="flex items-center gap-3 text-xl font-semibold">
          <span aria-hidden className={cx("size-4 shrink-0 rounded-sm ring-1 ring-ink/10", tintBg[categoryTint[name]])} />
          {name}
        </h2>
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex h-9 items-center rounded-full px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-line-2 hover:text-ink"
        >
          Tümü ({clubs.length})
        </button>
      </div>
      <ul className={cx("px-3 py-2", wide && "sm:grid sm:grid-cols-2 sm:gap-x-4")}>
        {shown.map((club) => (
          <li key={club.slug}>
            <Link
              href={`/k/${club.slug}`}
              className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-soft"
            >
              <ClubMark club={club} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{club.short}</span>
                {wide && <span className="block truncate text-xs text-muted">{club.summary}</span>}
              </span>
              {status(club) ?? <span className="text-xs text-muted tabular-nums">{club.members} üye</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function WeekBox({ events }: { events: Event[] }) {
  const upcoming = events
    .filter((e) => e.date >= TODAY && !e.cancelled)
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const tomorrow = new Date(Date.parse(TODAY) + 86_400_000).toISOString().slice(0, 10);
  const soon = upcoming.filter((e) => e.date <= tomorrow).length;

  return (
    <section
      style={{ "--i": 1 } as React.CSSProperties}
      className="stagger flex min-w-0 flex-col rounded-2xl bg-berry-soft p-5 lg:row-span-2"
    >
      <h2 className="font-display text-2xl leading-tight font-semibold">Bu hafta kampüste</h2>
      <p className="mt-1 text-ink-2">
        {upcoming.length} etkinlik var{soon > 0 && `, ${soon} tanesi bugün ve yarın`}.
      </p>
      <ul className="mt-4 flex-1 divide-y divide-berry/15">
        {upcoming.slice(0, 4).map((e) => (
          <li key={e.slug}>
            <Link
              href={`/e/${e.slug}`}
              className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface/70"
            >
              <DateLeaf iso={e.date} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{e.title}</span>
                <span className="text-sm text-ink-2 tabular-nums">{e.start}</span>
              </span>
              <EventPill event={{ ...e, registration: "none" }} />
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/bu-hafta" className={cx(buttonClass("primary"), "mt-5 w-full")}>
        Haftanın tamamını gör
      </Link>
    </section>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cx(
        "h-10 rounded-full px-4 text-sm font-medium transition-[background-color,transform] active:scale-[0.97]",
        on ? "bg-ink text-on-accent" : "bg-surface/80 text-ink-2 hover:bg-surface",
      )}
    >
      {children}
    </button>
  );
}
