"use client";

import Link from "next/link";
import { useState } from "react";
import { LoadError } from "./load-state";
import { useSession } from "./session";
import { ClubMark, MembershipPill, Skeleton, buttonClass } from "./ui";
import { useClubs, type Clubs } from "./use-clubs";
import { useLatestNews, useNextRegistration, useToday, useWeekEvents } from "./use-events";
import { WaveHero } from "./wave";
import { WeekPlanner, WeekSkeleton } from "./week-planner";
import { ClubBoard } from "./club-board";
import type { Announcement, Club, ClubSummary, ListedEvent } from "@/lib/types";
import { addDays, formatDate, formatRange, weekOf } from "@/lib/format";

/** Yalnızca tasarım incelemesinin örnek verisi; canlıda hepsi boştur */
type Props = {
  events: ListedEvent[];
  clubs: Club[];
  announcements: Announcement[];
};

/* Ana sayfa: ziyaretçi önce toplulukları görür, giriş yapmış öğrenci kendi haftasını. */
export function HomeView(props: Props) {
  const { loggedIn } = useSession();
  if (!loggedIn) return <ClubBoard landing clubs={props.clubs} events={props.events} />;
  return <AgendaView {...props} />;
}

/* Haftanın etkinlikleri ve yan sütun backend'den gelir. Bütün toplulukların duyurularını veren uç yok: ziyaretçiye duyuru yalnızca örnek veride görünür. */
export function AgendaView({ events: sample, clubs, announcements }: Props) {
  const { loggedIn } = useSession();
  const live = useClubs(clubs);
  const today = useToday();
  const [offset, setOffset] = useState(0);
  const week = today && weekOf(addDays(today, offset * 7));
  const { list, error, retry } = useWeekEvents(week || null, sample);
  const range = week && formatRange(week[0], week[6]);
  const title =
    offset === 0
      ? "Kampüste bu hafta"
      : offset === 1
        ? "Kampüste gelecek hafta"
        : offset === -1
          ? "Kampüste geçen hafta"
          : `Kampüste ${range}`;
  const count = list?.filter((e) => e.phase !== "cancelled").length;

  return (
    <main>
      <WaveHero compact>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl leading-[1.06] font-semibold sm:text-5xl">{title}</h1>
            <p className="mt-3 max-w-xl text-lg text-ink-2">
              {!range
                ? "Topluluk etkinlikleri gün gün burada."
                : count === undefined
                  ? `${range} arasındaki topluluk etkinlikleri.`
                  : count === 0
                    ? `${range} arasında topluluk etkinliği yok.`
                    : `${range} arasında ${count} topluluk etkinliği var.`}
              {!loggedIn && " Göz atmak için hesap gerekmez."}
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
          {error ? (
            <LoadError title="Etkinlikler yüklenemedi" error={error} onRetry={retry} />
          ) : week && today && list ? (
            <WeekPlanner key={week[0]} days={week} events={list} today={today} />
          ) : (
            <WeekSkeleton />
          )}
        </div>
        <aside className="flex min-w-0 flex-col gap-6">
          {loggedIn ? (
            <MemberAside live={live} today={today} events={sample} announcements={announcements} />
          ) : (
            <VisitorAside live={live} clubs={clubs} announcements={announcements} />
          )}
        </aside>
      </div>
    </main>
  );
}

function VisitorAside({ live, clubs, announcements }: { live: Clubs; clubs: Club[]; announcements: Announcement[] }) {
  const popular = [...(live.list ?? [])].sort((a, b) => b.members - a.members).slice(0, 5);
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
        <ClubsStatus live={live} empty={!popular.length} text="Henüz topluluk eklenmedi." />
        <ul className="mt-3 divide-y divide-line-2 rounded-2xl border border-line empty:hidden">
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
  live,
  today,
  events,
  announcements,
}: {
  live: Clubs;
  today: string | null;
  events: ListedEvent[];
  announcements: Announcement[];
}) {
  const next = useNextRegistration(events);
  const known = live.list ?? [];
  const mine = known.filter((c) => c.membership !== "none");
  const discover = known.filter((c) => c.membership === "none").slice(0, 4);
  const memberOf = known.filter((c) => c.membership === "member" || c.membership === "admin");
  const news = useLatestNews(memberOf.map((c) => c.slug), announcements);

  return (
    <>
      {next && (
        <Link href={`/e/${next.slug}`} className="group block rounded-2xl bg-pink p-5">
          <p className="font-display text-2xl leading-tight font-semibold">{next.title}</p>
          <p className="mt-2 text-sm text-ink-2">
            Sıradaki kaydın: {next.date === today ? "bugün" : formatDate(next.date).long} {next.start}
            {(next.online || next.place) && `, ${next.online ? "çevrim içi" : next.place}`}.
          </p>
          <p className="mt-4 text-sm font-medium underline decoration-berry/40 decoration-2 underline-offset-2 transition-colors group-hover:decoration-berry">
            Ayrıntılar
          </p>
        </Link>
      )}

      <section>
        <h2 className="font-display text-lg font-semibold">Toplulukların</h2>
        <ClubsStatus live={live} empty={!mine.length} text="Henüz bir topluluğa başvurmadın." />
        <ul className="mt-3 divide-y divide-line-2 rounded-2xl border border-line empty:hidden">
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

      <NewsList title="Topluluklarından duyurular" items={news} clubs={memberOf} />

      {discover.length > 0 && (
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
      )}
    </>
  );
}

/* Yan sütundaki topluluk listesinin yerine: yükleniyor, okunamadı ya da boş */
function ClubsStatus({ live, empty, text }: { live: Clubs; empty: boolean; text: string }) {
  if (live.error)
    return (
      <p role="alert" className="mt-3 text-sm text-ink-2">
        Topluluklar yüklenemedi.{" "}
        <button type="button" onClick={live.retry} className="font-semibold underline underline-offset-2">
          Tekrar dene
        </button>
      </p>
    );
  if (!live.list) return <Skeleton className="mt-3 h-32 w-full rounded-2xl" />;
  return empty ? <p className="mt-3 text-sm text-ink-2">{text}</p> : null;
}

function NewsList({ title, items, clubs }: { title: string; items: Announcement[]; clubs: ClubSummary[] }) {
  if (!items.length) return null;
  return (
    <section>
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      <div className="mt-2 flex flex-col divide-y divide-line-2">
        {items.map((a) => {
          const d = formatDate(a.date);
          return (
            <article key={a.id} className="py-3">
              <p className="text-sm text-muted">
                {clubs.find((c) => c.slug === a.club)!.short}, <time dateTime={a.date}>{d.day} {d.month}</time>
              </p>
              <p className="mt-0.5 text-sm font-semibold wrap-anywhere">
                <Link href={`/k/${a.club}`} className="transition-colors hover:text-berry">
                  {a.title}
                </Link>
              </p>
              {a.body && <p className="mt-0.5 line-clamp-3 text-sm wrap-anywhere text-ink-2">{a.body}</p>}
            </article>
          );
        })}
      </div>
    </section>
  );
}
