"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AskFirst } from "./ask-first";
import { AuthPrompt, useSession } from "./session";
import { ReportNote } from "./report-link";
import { VerifyFirst } from "./verify-notice";
import { ButtonLink, ClubMark, DateLeaf, Icon, Pill, buttonClass, cx } from "./ui";
import { ActionError, useAction } from "./use-action";
import { WaveHero } from "./wave";
import { asVisitor, calendarUrl, type EventPage } from "@/lib/event-api";
import { cancelWarning, timeRange } from "@/lib/events";
import { formatDate } from "@/lib/format";
import type { Event } from "@/lib/types";

/** Başarısız olan işlem ApiError fırlatır */
export type EventActions = {
  register: () => Promise<void>;
  /** "unchanged": etkinlik bu arada başlamış ya da iptal edilmiş, kayıt yerinde kaldı */
  cancel: () => Promise<"cancelled" | "unchanged">;
};

type State = "open" | "registered" | "full" | "cancelled" | "ongoing" | "past" | "closed" | "membersOnly" | "unverified";

/* Sunucunun söylediği neden ekrandaki duruma çevrilir; kurallar burada yeniden hesaplanmaz (plan 14.2) */
function stateOf({ event, blocked, ongoing }: EventPage): State {
  switch (blocked) {
    case "EVENT_CANCELLED":
      return "cancelled";
    case "EVENT_PAST":
      return ongoing ? "ongoing" : "past";
    case "REGISTRATION_CLOSED":
      return event.registration === "registered" ? "registered" : "closed";
    case "ALREADY_REGISTERED":
      return "registered";
    case "EMAIL_NOT_VERIFIED":
      return "unverified";
    case "MEMBERS_ONLY":
      return "membersOnly";
    case "EVENT_FULL":
      return "full";
    case "LOGIN_REQUIRED":
      // Dolu etkinlik için boşuna hesap istenmez.
      return event.left === 0 ? "full" : "open";
    default:
      return "open";
  }
}

export function EventView({ page, actions }: { page: EventPage; actions: EventActions }) {
  const { status } = useSession();
  // Yalnızca çıkış yaptığı kesin olan kişi ziyaretçi sayılır; oturum okunamadıysa sunucunun etkinlik yanıtı geçerlidir.
  const shown = status === "visitor" ? asVisitor(page) : page;
  const { event, club, blocked } = shown;
  const state = stateOf(shown);
  const over = state === "past" || state === "cancelled";
  const closed = blocked === "REGISTRATION_CLOSED";
  const f = formatDate(event.date);

  const [prompt, setPrompt] = useState(false);
  const [notice, setNotice] = useState("");
  const noticeBox = useRef<HTMLParagraphElement>(null);
  // Basılan düğme ekrandan kalkınca odak kaybolmasın; sonuç ekran okuyucuya da söylenir.
  useEffect(() => {
    if (notice) noticeBox.current?.focus({ preventScroll: true });
  }, [notice]);
  // Next önceki sayfayı gizli tutar; dönünce eski sonuç yeniden okunmasın.
  useEffect(() => () => setNotice(""), []);

  const { busy, error, start, clearError } = useAction(async () => {
    setNotice("");
    await actions.register();
    setNotice("Etkinliğe kaydın alındı.");
  });
  const register = () => (blocked === "LOGIN_REQUIRED" ? setPrompt(true) : void start());
  const cancel = async () => {
    clearError();
    setNotice("");
    const result = await actions.cancel();
    setNotice(
      result === "cancelled"
        ? "Etkinlik kaydın iptal edildi."
        : "Kaydın iptal edilemedi: etkinlik bu arada başlamış ya da iptal edilmiş.",
    );
  };
  const main = { state, busy, onRegister: register };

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
              "mt-5 max-w-3xl text-4xl leading-[1.06] font-semibold break-words sm:text-5xl",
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

        <p ref={noticeBox} tabIndex={-1} role="status" className="sr-only">
          {notice}
        </p>

        <div className="mx-auto grid max-w-6xl gap-10 px-5 pb-32 lg:pb-20 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0">
            {state === "cancelled" && (
              <div className="mb-6 rounded-2xl bg-no-soft p-4 text-sm">
                <p className="font-semibold text-no">Bu etkinlik iptal edildi</p>
                {event.cancelReason && <p className="mt-1 break-words text-ink-2">{event.cancelReason}</p>}
                {event.registration === "registered" && (
                  <p className="mt-1 text-ink-2">Kaydın için yapman gereken bir şey yok.</p>
                )}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4">
                <DateLeaf iso={event.date} />
                <div>
                  <p className="font-semibold">
                    {f.day} {f.month} {f.weekday}
                  </p>
                  <p className="text-sm text-muted">{timeRange(event)}</p>
                </div>
              </div>
              <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-peach">
                  <Icon name="pin" className="size-5" />
                </span>
                <Place event={event} over={over} />
              </div>
            </div>

            <section className="mt-10 max-w-prose">
              <h2 className="text-2xl font-semibold">{over ? "Etkinlik hakkında" : "Neler yapacağız?"}</h2>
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

            {event.bring && !over && (
              <p className="mt-9 max-w-prose">
                <span className="font-semibold">Yanına al: </span>
                {event.bring}
              </p>
            )}
            <ReportNote kind="Etkinlik" title={event.title} path={`/e/${event.slug}`} />
          </div>

          {/* Kayıt kartı. Mobilde işlem alt çubuktadır; kart yalnızca kaydı iptal etmek ve takvim için görünür. */}
          <aside className={cx(state !== "registered" && "hidden lg:block")}>
            <div className="sticky top-24 rounded-2xl border border-line bg-surface p-6">
              <RegisterBox {...main} event={event} closed={closed} error={error} onCancel={cancel} />
            </div>
          </aside>
        </div>
      </main>

      {/* Mobilde sabit alt çubuk */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface p-4 lg:hidden">
        <div className="mx-auto max-w-xl">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{event.title}</p>
              <p className="text-xs text-muted">
                {f.weekdayShort} {f.day} {f.month}, {event.start}
                {event.left !== undefined && state === "open" && `, ${event.left} yer kaldı`}
              </p>
            </div>
            <MainAction {...main} compact />
          </div>
          <ActionError error={error} />
        </div>
      </div>

      {prompt && <AuthPrompt club={club} action="Etkinliğe kayıt olmak" onClose={() => setPrompt(false)} />}
    </>
  );
}

function Place({ event, over }: { event: Event; over: boolean }) {
  if (!event.online)
    return <p className="min-w-0 font-semibold break-words">{event.place ?? "Konum üyelere açık"}</p>;
  return (
    <div className="min-w-0">
      <p className="font-semibold">Çevrim içi</p>
      {over ? null : event.onlineUrl ? (
        <a
          href={event.onlineUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-medium break-all text-berry underline underline-offset-2"
        >
          Katılım bağlantısı<span className="sr-only"> (yeni sekmede açılır)</span>
        </a>
      ) : (
        <p className="text-sm text-muted">Bağlantıyı kayıtlı olanlar görür.</p>
      )}
    </div>
  );
}

function RegisterBox({
  state,
  busy,
  event,
  closed,
  error,
  onRegister,
  onCancel,
}: {
  state: State;
  busy: boolean;
  event: Event;
  /** Son kayıt anı geçti */
  closed: boolean;
  error: unknown;
  onRegister: () => void;
  onCancel: () => Promise<void>;
}) {
  const wasRegistered = event.registration === "registered";
  if (state === "past" || state === "ongoing" || state === "cancelled")
    return (
      <>
        <p className="font-semibold">
          {state === "past"
            ? "Bu etkinlik sona erdi"
            : state === "ongoing"
              ? "Bu etkinlik başladı"
              : "Bu etkinliğe kayıt alınmıyor"}
        </p>
        {wasRegistered && state !== "cancelled" && (
          <p className="mt-1 text-sm text-ink-2">
            {state === "past" ? "Bu etkinliğe kayıtlıydın." : "Bu etkinliğe kayıtlısın."}
          </p>
        )}
        <ActionError error={error} />
        <ButtonLink href={`/k/${event.club}`} variant="outline" className="mt-4 w-full">
          Topluluğun sayfasına git
        </ButtonLink>
      </>
    );
  const until = event.registrationDeadline && formatDate(event.registrationDeadline);
  return (
    <>
      {/* Yalnızca kalan yer yazar: kontenjan ve kayıt sayısı herkese açık değildir (karar #23) */}
      {event.left !== undefined && !closed && (
        <p className="mb-5 font-display text-3xl font-medium tabular-nums">
          {event.left === 0 ? "Doldu" : event.left}
          {event.left !== 0 && <span className="ml-1.5 font-sans text-base font-medium text-ink-2">yer kaldı</span>}
        </p>
      )}

      {state === "registered" ? (
        <>
          <p className="flex items-center gap-2 font-semibold text-ok">
            <Icon name="check" /> Kayıtlısın
          </p>
          <AskFirst
            action="Kaydımı iptal et"
            about={event.title}
            question="Kaydın iptal edilsin mi?"
            detail={cancelWarning(closed)}
            onYes={onCancel}
          />
        </>
      ) : (
        <MainAction state={state} busy={busy} onRegister={onRegister} />
      )}
      <ActionError error={error} />
      {state === "open" && until && (
        <p className="mt-2 text-center text-sm text-ink-2">
          Son kayıt {until.day} {until.month}
          {event.registrationDeadlineTime && `, ${event.registrationDeadlineTime}`}
        </p>
      )}

      <a href={calendarUrl(event.slug)} download className={cx(buttonClass("ghost"), "mt-3 w-full")}>
        <Icon name="calendar" /> Takvimime ekle
      </a>

      <p className="mt-5 border-t border-line-2 pt-4 text-sm leading-relaxed text-muted">
        {state === "closed"
          ? "Son kayıt tarihi geçti. Topluluğun sayfasından sonraki etkinliklere bakabilirsin."
          : closed
            ? "Gelemeyeceksen kaydını iptal et, topluluk kaç kişinin geleceğini bilsin."
            : "Kayıt ücretsiz. Gelemeyeceksen kaydını iptal et, yerin başka birine açılsın."}
      </p>
    </>
  );
}

function MainAction({
  state,
  busy,
  onRegister,
  compact,
}: {
  state: State;
  busy: boolean;
  onRegister: () => void;
  compact?: boolean;
}) {
  const size = compact ? "md" : "lg";
  const wide = compact ? "" : "w-full";

  switch (state) {
    case "open":
      return (
        <button
          type="button"
          onClick={onRegister}
          aria-disabled={busy}
          aria-busy={busy}
          className={cx(buttonClass("primary", size), wide)}
        >
          {busy ? "Gönderiliyor…" : "Kayıt ol"}
        </button>
      );
    case "registered":
      return <Pill tone="ok">Kayıtlısın</Pill>;
    case "full":
      return (
        <button type="button" disabled className={cx(buttonClass("outline", size), wide)}>
          Kontenjan doldu
        </button>
      );
    case "closed":
      return compact ? (
        <Pill>Kayıt kapandı</Pill>
      ) : (
        <button type="button" disabled className={cx(buttonClass("outline", size), wide)}>
          Kayıt kapandı
        </button>
      );
    case "unverified":
      return <VerifyFirst action="Etkinliğe kayıt olmak" compact={compact} />;
    case "membersOnly":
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
    case "ongoing":
      return <Pill>Başladı</Pill>;
    case "past":
      return <Pill>Sona erdi</Pill>;
    case "cancelled":
      return <Pill tone="no">İptal edildi</Pill>;
  }
}
