"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "./session";
import { ClubMark, MembershipPill, buttonClass } from "./ui";
import { WaveHero } from "./wave";
import { WeekPlanner } from "./week-planner";
import { ClubBoard } from "./club-board";
import type { Announcement, Club, Event } from "@/lib/types";
import { addDays, formatDate, formatRange, weekOf } from "@/lib/format";
import { TODAY } from "@/mocks/today";

type Props = {
  days: string[];
  events: Event[];
  clubs: Club[];
  announcements: Announcement[];
};

/* Ana sayfa: ziyaretçi önce toplulukları görür, giriş yapmış öğrenci kendi haftasını. */
export function HomeView(props: Props) {
  const { loggedIn } = useSession();
  if (!loggedIn) {
    return <ClubBoard landing clubs={props.clubs} events={props.events} days={props.days} />;
  }
  return <AgendaView {...props} />;
}

export function AgendaView({
  days,
  events,
  clubs,
  announcements,
}: {
  days: string[];
  events: Event[];
  clubs: Club[];
  announcements: Announcement[];
}) {
  const { loggedIn } = useSession();
  const [offset, setOffset] = useState(0);
  const week = offset === 0 ? days : weekOf(addDays(TODAY, offset * 7));
  const weekEvents = events.filter((e) => week.includes(e.date));
  const title =
    offset === 0
      ? "Kampüste bu hafta"
      : offset === 1
        ? "Kampüste gelecek hafta"
        : offset === -1
          ? "Kampüste geçen hafta"
          : `Kampüste ${formatRange(week[0], week[6])}`;

  // Ziyaretçi kişisel durum görmez: kayıt rozetleri kalkar.
  const shown = loggedIn ? weekEvents : weekEvents.map((e) => ({ ...e, registration: "none" as const }));

  return (
    <main>
      <WaveHero compact>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl leading-[1.06] font-semibold sm:text-5xl">{title}</h1>
            <p className="mt-3 max-w-xl text-lg text-ink-2">
              {formatRange(week[0], week[6])} arasında {weekEvents.filter((e) => !e.cancelled).length} topluluk etkinliği
              var.{!loggedIn && " Göz atmak için hesap gerekmez."}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setOffset((o) => o - 1)}
              className={buttonClass("outline", "sm")}
            >
              Önceki hafta
            </button>
            {offset !== 0 && (
              <button type="button" onClick={() => setOffset(0)} className={buttonClass("ghost", "sm")}>
                Bu hafta
              </button>
            )}
            <button type="button" onClick={() => setOffset((o) => o + 1)} className={buttonClass("outline", "sm")}>
              Sonraki hafta
            </button>
          </div>
        </div>
      </WaveHero>

      <div className="mx-auto grid max-w-6xl gap-10 px-5 pb-20 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <WeekPlanner key={week[0]} days={week} events={shown} clubs={clubs} today={TODAY} />
        </div>
        <aside className="flex min-w-0 flex-col gap-6">
          {loggedIn ? (
            <MemberAside events={events} clubs={clubs} announcements={announcements} />
          ) : (
            <VisitorAside clubs={clubs} announcements={announcements} />
          )}
        </aside>
      </div>
    </main>
  );
}

function VisitorAside({ clubs, announcements }: { clubs: Club[]; announcements: Announcement[] }) {
  const popular = [...clubs].sort((a, b) => b.members - a.members).slice(0, 5);
  const news = announcements.filter((a) => !a.membersOnly).slice(0, 2);

  return (
    <>
      <div className="rounded-2xl bg-pink p-5">
        <p className="font-display text-xl leading-snug font-semibold">Başvuru ve kayıt için hesap gerekir</p>
        <ol className="mt-4 space-y-2 text-sm text-ink-2">
          {["Hesabını aç", "Topluluğa başvur ya da etkinliğe kayıt ol", "Sonucu hesabından takip et"].map((t, i) => (
            <li key={t} className="flex items-center gap-2.5">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-surface text-xs font-medium text-ink-2 tabular-nums">
                {i + 1}
              </span>
              {t}
            </li>
          ))}
        </ol>
        <Link href="/kayit" className={`${buttonClass("primary")} mt-5 w-full`}>
          Hesap aç
        </Link>
        <p className="mt-2.5 text-center text-sm text-ink-2">
          Hesabın var mı?{" "}
          <Link href="/giris" className="font-medium underline underline-offset-2">
            Giriş yap
          </Link>
        </p>
      </div>

      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg font-semibold">Kalabalık topluluklar</h2>
          <Link href="/topluluklar" className="text-sm font-medium text-berry hover:underline">
            Tüm topluluklar
          </Link>
        </div>
        <ul className="mt-3 divide-y divide-line-2 rounded-2xl border border-line">
          {popular.map((c) => (
            <li key={c.slug}>
              <Link href={`/k/${c.slug}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-soft">
                <ClubMark club={c} size="sm" />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{c.short}</span>
                <span className="text-sm text-muted">{c.members} üye</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <NewsList title="Son duyurular" items={news} clubs={clubs} />
    </>
  );
}

function MemberAside({
  events,
  clubs,
  announcements,
}: {
  events: Event[];
  clubs: Club[];
  announcements: Announcement[];
}) {
  const next = events
    .filter((e) => e.registration === "registered" && e.date >= TODAY && !e.cancelled)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const mine = clubs.filter((c) => c.membership !== "none");
  const discover = clubs.filter((c) => c.membership === "none").slice(0, 4);
  const memberOf = clubs.filter((c) => c.membership === "member" || c.membership === "admin");
  const news = announcements.filter((a) => memberOf.some((c) => c.slug === a.club));

  return (
    <>
      {next && (
        <Link href={`/e/${next.slug}`} className="group block rounded-2xl bg-pink p-5">
          <p className="font-display text-2xl leading-tight font-semibold">{next.title}</p>
          <p className="mt-2 text-sm text-ink-2">
            Sıradaki kaydın: {next.date === TODAY ? "bugün" : formatDate(next.date).weekday} {next.start}
            {next.place && `, ${next.place}`}.
          </p>
          <p className="mt-4 text-sm font-medium underline decoration-berry/40 decoration-2 underline-offset-2 transition-colors group-hover:decoration-berry">
            Ayrıntılar
          </p>
        </Link>
      )}

      <section>
        <h2 className="font-display text-lg font-semibold">Toplulukların</h2>
        <ul className="mt-3 divide-y divide-line-2 rounded-2xl border border-line">
          {mine.map((c) => (
            <li key={c.slug}>
              <Link href={`/k/${c.slug}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-soft">
                <ClubMark club={c} size="sm" />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{c.short}</span>
                <MembershipPill status={c.membership} />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <NewsList title="Topluluklarından duyurular" items={news} clubs={clubs} />

      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg font-semibold">Henüz tanışmadıkların</h2>
          <Link href="/topluluklar" className="text-sm font-medium text-berry hover:underline">
            Tümü
          </Link>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {discover.map((c) => (
            <Link key={c.slug} href={`/k/${c.slug}`} className="rounded-xl border border-line p-3 transition-colors hover:border-ink-2">
              <ClubMark club={c} size="sm" />
              <p className="mt-2 text-sm leading-tight font-semibold">{c.short}</p>
              <p className="mt-0.5 text-sm text-muted">{c.members} üye</p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}

function NewsList({ title, items, clubs }: { title: string; items: Announcement[]; clubs: Club[] }) {
  if (!items.length) return null;
  return (
    <section>
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      <div className="mt-2 flex flex-col divide-y divide-line-2">
        {items.map((a) => {
          const d = formatDate(a.date);
          return (
            <article key={a.title} className="py-3">
              <p className="text-sm text-muted">
                {clubs.find((c) => c.slug === a.club)!.short}, <time dateTime={a.date}>{d.day} {d.month}</time>
              </p>
              <p className="mt-0.5 text-sm font-semibold">{a.title}</p>
              {a.body && <p className="mt-0.5 text-sm text-ink-2">{a.body}</p>}
            </article>
          );
        })}
      </div>
    </section>
  );
}
