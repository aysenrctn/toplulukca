"use client";

import Link from "next/link";
import { useState } from "react";
import { PreviewSwitch } from "./preview-switch";
import { AuthPrompt, useNeedsVerification, useSession } from "./session";
import { VerifyFirst } from "./verify-notice";
import { ButtonLink, ClubMark, DateLeaf, Icon, Pill, buttonClass, cx } from "./ui";
import { WaveHero } from "./wave";
import type { Club, Event } from "@/lib/types";
import { eventPhase } from "@/lib/events";
import { formatDate } from "@/lib/format";
import { downloadIcs } from "@/lib/ics";
import { TODAY } from "@/mocks/today";

type State = "open" | "registered" | "full" | "cancelled" | "past" | "closed" | "membersOnly" | "unverified";

function initialState(e: Event): State {
  const phase = eventPhase(e, TODAY);
  if (phase === "cancelled" || phase === "past") return phase;
  if (e.registration === "registered") return "registered";
  if (phase === "closed") return "closed";
  if (e.capacity && e.registered >= e.capacity) return "full";
  return "open";
}

export function EventView({ event, club }: { event: Event; club: Club }) {
  const { loggedIn } = useSession();
  const [raw, setState] = useState<State>(initialState(event));
  const [prompt, setPrompt] = useState(false);
  // Son kayıt günü geçtiyse iptal edilen kaydın yerine yenisi açılamaz.
  const closed = eventPhase(event, TODAY) === "closed";
  // Ziyaretçinin kaydı olamaz; kayıt olmak isterse önce hesap.
  // Üyelere özel etkinlik: konumu üye görür, üye olmayan giriş yapmış kullanıcı kayıt olamaz (backend: blockedReason MEMBERS_ONLY).
  const isMember = loggedIn && (club.membership === "member" || club.membership === "admin");
  const blocked = Boolean(event.membersOnly) && loggedIn && !isMember && raw === "open";
  // Backend'deki sıra: e-posta doğrulaması üyelik şartından önce bakılır (blockedReason EMAIL_NOT_VERIFIED).
  const unverified = useNeedsVerification() && raw === "open";
  const state: State = unverified
    ? "unverified"
    : blocked
      ? "membersOnly"
      : !loggedIn && raw === "registered"
        ? closed
          ? "closed"
          : "open"
        : raw;
  // Konum üye olmayana sunucudan hiç gelmez (place yok); ziyaretçi önizlemesinde de gizlenir.
  const placeVisible = event.place !== undefined && (!event.membersOnly || isMember);
  const change = (s: State) =>
    !loggedIn && s === "registered" ? setPrompt(true) : setState(s === "open" && closed ? "closed" : s);
  const f = formatDate(event.date);

  const cap = event.capacity;
  // Örnek veride registered sayısı mevcut kaydı da içerir; kayıt eklenince/iptal edilince sayaç buna göre oynar.
  const wasRegistered = event.registration === "registered";
  const nowRegistered = state === "registered";
  const count =
    state === "full" && cap ? cap : event.registered + (nowRegistered && !wasRegistered ? 1 : 0) - (!nowRegistered && wasRegistered ? 1 : 0);
  const left = cap ? Math.max(cap - count, 0) : undefined;

  return (
    <>
      <main>
        {/* Başlık topluluğun kendi renginde */}
        <WaveHero compact tint={club.tint}>
          <nav aria-label="Konum" className="flex items-center gap-2 text-sm text-ink-2">
            <Link href="/topluluklar" className="hover:underline">
              Topluluklar
            </Link>
            <span aria-hidden>/</span>
            <Link href={`/k/${club.slug}`} className="hover:underline">
              {club.short}
            </Link>
          </nav>
          <h1
            className={cx(
              "mt-5 max-w-3xl text-4xl leading-[1.06] font-semibold sm:text-5xl",
              state === "cancelled" && "text-ink-2 line-through decoration-2",
            )}
          >
            {event.title}
          </h1>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <ClubMark club={club} size="sm" onTint />
            <span className="font-medium text-ink-2">{club.name}</span>
            {event.membersOnly && <Pill>Üyelere özel</Pill>}
          </div>
        </WaveHero>

        <div className="mx-auto grid max-w-6xl gap-10 px-5 pb-32 lg:pb-20 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0">
            {state === "cancelled" && (
              <div className="mb-6 rounded-2xl bg-no-soft p-4 text-sm">
                <p className="font-semibold text-no">Bu etkinlik iptal edildi</p>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4">
                <DateLeaf iso={event.date} />
                <div>
                  <p className="font-semibold">
                    {f.day} {f.month} {f.weekday}
                  </p>
                  <p className="text-sm text-muted">
                    {event.start}-{event.end}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-peach">
                  <Icon name="pin" className="size-5" />
                </span>
                <p className="font-semibold">{placeVisible ? event.place : "Konum üyelere açık"}</p>
              </div>
            </div>

            <section className="mt-10 max-w-prose">
              <h2 className="text-2xl font-semibold">{state === "past" ? "Etkinlik hakkında" : "Neler yapacağız?"}</h2>
              <div className="mt-3 space-y-3 text-base leading-relaxed text-ink-2">
                {event.description.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </section>

            {!!event.program?.length && (
              <section className="mt-10 max-w-prose">
                <h2 className="flex items-center gap-3 text-2xl font-semibold">
                  <span aria-hidden className="grid size-10 place-items-center rounded-xl bg-berry text-on-accent">
                    <Icon name="clock" className="size-5" />
                  </span>
                  Program
                </h2>
                <ol className="mt-6">
                  {event.program.map((p) => (
                    <li key={p.time} className="group relative flex gap-5 pb-6 last:pb-0">
                      <span className="w-14 shrink-0 font-display text-xl leading-6 font-semibold text-berry tabular-nums">
                        {p.time}
                      </span>
                      <span aria-hidden className="mt-1.5 size-3 shrink-0 rounded-full bg-berry" />
                      {/* Adımları bağlayan çizgi, noktaların ortasından geçer */}
                      <span
                        aria-hidden
                        className="absolute top-4 -bottom-2 left-[81px] w-0.5 bg-berry/30 group-last:hidden"
                      />
                      <p className="font-semibold">{p.text}</p>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {event.bring && state !== "past" && (
              <p className="mt-9 max-w-prose">
                <span className="font-semibold">Yanına al: </span>
                {event.bring}
              </p>
            )}
          </div>

          {/* Kayıt kartı */}
          <aside className="hidden lg:block">
            <div className="sticky top-24 rounded-2xl border border-line bg-surface p-6">
              <RegisterBox
                state={state}
                cap={cap}
                count={count}
                left={left}
                closed={closed}
                deadline={event.registrationDeadline}
                clubSlug={club.slug}
                wasRegistered={loggedIn && wasRegistered}
                onChange={change}
                onCalendar={() => downloadIcs(event, club.name)}
              />
            </div>
          </aside>
        </div>
      </main>

      {/* Mobilde sabit alt çubuk */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface p-4 lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{event.title}</p>
            <p className="text-xs text-muted">
              {f.weekdayShort} {f.day} {f.month}, {event.start}
              {left !== undefined && state === "open" && `, ${left} yer kaldı`}
            </p>
          </div>
          <MainAction state={state} onChange={change} compact />
        </div>
      </div>

      {prompt && <AuthPrompt club={club} action="Etkinliğe kayıt olmak" onClose={() => setPrompt(false)} />}

      <PreviewSwitch
        value={state}
        onChange={setState}
        options={[
          { value: "open", label: "Kayıt açık" },
          ...(loggedIn ? [{ value: "registered" as const, label: "Kayıtlı" }] : []),
          { value: "full", label: "Doldu" },
          { value: "closed", label: "Kayıt kapandı" },
          { value: "past", label: "Sona erdi" },
          { value: "cancelled", label: "İptal" },
        ]}
      />
    </>
  );
}

function RegisterBox({
  state,
  cap,
  count,
  left,
  closed,
  deadline,
  clubSlug,
  wasRegistered,
  onChange,
  onCalendar,
}: {
  state: State;
  cap?: number;
  count: number;
  left?: number;
  /** Son kayıt günü geçti */
  closed: boolean;
  deadline?: string;
  clubSlug: string;
  wasRegistered: boolean;
  onChange: (s: State) => void;
  onCalendar: () => void;
}) {
  if (state === "past" || state === "cancelled")
    return (
      <>
        <p className="font-semibold">{state === "past" ? "Bu etkinlik sona erdi" : "Bu etkinliğe kayıt alınmıyor"}</p>
        {state === "past" && wasRegistered && <p className="mt-1 text-sm text-ink-2">Bu etkinliğe kayıtlıydın.</p>}
        <ButtonLink href={`/k/${clubSlug}`} variant="outline" className="mt-4 w-full">
          Topluluğun sayfasına git
        </ButtonLink>
      </>
    );
  const until = deadline && formatDate(deadline);
  return (
    <>
      {cap && !closed && state !== "closed" && (
        <div className="mb-5">
          <div className="flex items-baseline justify-between">
            <p className="font-display text-3xl font-medium tabular-nums">
              {left === 0 ? "Doldu" : left}
              {left !== 0 && <span className="ml-1.5 font-sans text-base font-medium text-ink-2">yer kaldı</span>}
            </p>
            <p className="text-sm text-muted tabular-nums">
              {count}/{cap}
            </p>
          </div>
          {/* Tek parça doluluk çubuğu (Hallmark 82: koltuk başına işaret yok) */}
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-line" aria-hidden>
            <div className="h-full origin-left rounded-full bg-berry" style={{ transform: `scaleX(${count / cap})` }} />
          </div>
        </div>
      )}

      <MainAction state={state} onChange={onChange} />
      {state === "open" && until && (
        <p className="mt-2 text-center text-sm text-ink-2">
          Son kayıt günü {until.day} {until.month}
        </p>
      )}
      {state === "registered" && closed && (
        <p className="mt-2 text-sm text-ink-2">Kayıtlar kapandı; iptal edersen yeniden kayıt olamazsın.</p>
      )}

      <button type="button" onClick={onCalendar} className={cx(buttonClass("ghost", "sm"), "mt-3 w-full")}>
        <Icon name="calendar" /> Takvimime ekle
      </button>

      <p className="mt-5 border-t border-line-2 pt-4 text-sm leading-relaxed text-muted">
        {state === "closed"
          ? "Son kayıt günü geçti. Topluluğun sayfasından sonraki etkinliklere bakabilirsin."
          : "Kayıt ücretsiz. Gelemeyeceksen kaydını iptal et, yerin başka birine açılsın."}
      </p>
    </>
  );
}

function MainAction({
  state,
  onChange,
  compact,
}: {
  state: State;
  onChange: (s: State) => void;
  compact?: boolean;
}) {
  const size = compact ? "md" : "lg";
  const wide = compact ? "" : "w-full";

  if (state === "open")
    return (
      <button type="button" onClick={() => onChange("registered")} className={cx(buttonClass("primary", size), wide)}>
        Kayıt ol
      </button>
    );
  if (state === "registered")
    return compact ? (
      <Pill tone="ok">Kayıtlısın</Pill>
    ) : (
      <div>
        <p className="flex items-center gap-2 font-semibold text-ok">
          <Icon name="check" /> Kayıtlısın
        </p>
        <button
          type="button"
          onClick={() => onChange("open")}
          className="mt-2 text-sm font-medium text-ink-2 underline underline-offset-2"
        >
          Kaydımı iptal et
        </button>
      </div>
    );
  if (state === "full")
    return (
      <button type="button" disabled className={cx(buttonClass("outline", size), wide)}>
        Kontenjan doldu
      </button>
    );
  if (state === "closed")
    return compact ? (
      <Pill>Kayıt kapandı</Pill>
    ) : (
      <button type="button" disabled className={cx(buttonClass("outline", size), wide)}>
        Kayıt kapandı
      </button>
    );
  if (state === "past") return <Pill>Sona erdi</Pill>;
  if (state === "unverified") return <VerifyFirst action="Etkinliğe kayıt olmak" compact={compact} />;
  if (state === "membersOnly")
    return compact ? (
      <Pill>Yalnızca üyeler</Pill>
    ) : (
      <div>
        <button type="button" disabled className={cx(buttonClass("outline", size), wide)}>
          Yalnızca üyeler kayıt olabilir
        </button>
        <p className="mt-2 text-sm text-ink-2">Bu etkinliğe kayıt için önce topluluğa üye olmalısın.</p>
      </div>
    );
  return compact ? <Pill tone="no">İptal edildi</Pill> : null;
}
