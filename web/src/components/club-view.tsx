"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { EventRow } from "./event-row";
import { PreviewSwitch } from "./preview-switch";
import { AuthPrompt, useDialogFocus, useEscape, useNeedsVerification, useSession } from "./session";
import { VerifyFirst } from "./verify-notice";
import { ClubMark, Icon, Pill, buttonClass, cx } from "./ui";
import { WaveHero } from "./wave";
import type { Announcement, ApplicationQuestion, Club, Event, Membership } from "@/lib/types";
import { ANSWER_MAX_LENGTH, validateAnswer, validateAnswers } from "@/lib/applications";
import { LAST_ADMIN_TEXT, type LastAdminBlock } from "@/lib/admin";
import { errorText, isApiError } from "@/lib/api-errors";
import { formatDate } from "@/lib/format";
import { PREVIEW } from "@/config/preview";

type Tab = "events" | "news" | "about";

/** Başarısız olan işlem ApiError fırlatır */
export type ClubActions = {
  apply: (answers: Record<string, string>) => Promise<void>;
  withdraw: () => Promise<void>;
  leave: () => Promise<void>;
  /** Topluluğu (soruları ve kişinin durumunu) sunucudan yeniden okur */
  reload: () => Promise<Club>;
};

export function ClubView({
  club,
  actions,
  panel,
  today,
  lastAdmin = null,
  events,
  news,
  onPreview,
}: {
  club: Club;
  actions: ClubActions;
  /** Yönetim panelinin adresi */
  panel: string;
  today: string;
  /** Ayrılmayı engellediği baştan bilinen son yönetici kuralı; bilinmiyorsa backend'in yanıtından anlaşılır */
  lastAdmin?: LastAdminBlock | null;
  /** Yoksa bölüm henüz sunucuya bağlı değildir */
  events?: Event[];
  news?: Announcement[];
  onPreview?: (status: Membership) => void;
}) {
  const { loggedIn } = useSession();
  const [prompt, setPrompt] = useState(false);
  // Ziyaretçi için kişisel durum yok.
  const status: Membership = loggedIn ? club.membership : "none";
  const shown = (events ?? []).map((e) => (loggedIn ? e : { ...e, registration: "none" as const }));
  const [tab, setTab] = useState<Tab>("events");
  const [applying, setApplying] = useState(false);

  const isMember = status === "member" || status === "admin";
  const upcoming = shown.filter((e) => e.date >= today);
  const past = shown.filter((e) => e.date < today);

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "events", label: "Etkinlikler", count: events && upcoming.length },
    { id: "news", label: "Duyurular", count: news?.length },
    { id: "about", label: "Hakkında" },
  ];

  return (
    <>
      <main>
        {/* Başlık topluluğun kendi renginde */}
        <WaveHero compact tint={club.tint}>
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-7">
            <ClubMark club={club} size="xl" onTint />
            <div className="min-w-0">
              <h1 className="max-w-3xl text-4xl leading-[1.06] font-semibold sm:text-5xl">{club.name}</h1>
              <p className="mt-3 text-lg text-ink-2">
                {club.category}, {club.members} üye
              </p>
            </div>
          </div>
        </WaveHero>

        <div className="mx-auto grid max-w-6xl gap-10 px-5 pb-24 lg:grid-cols-[330px_minmax(0,1fr)]">
          {/* Sol: katılma kartı */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl border border-line bg-surface p-6">
              <p className="text-ink-2">{club.summary}</p>

              <div className="mt-6">
                <JoinArea
                  status={status}
                  club={club}
                  lastAdmin={lastAdmin}
                  actions={actions}
                  panel={panel}
                  today={today}
                  onJoin={() => (loggedIn ? setApplying(true) : setPrompt(true))}
                />
              </div>

              <dl className="mt-6 space-y-3 border-t border-line-2 pt-5 text-sm empty:hidden">
                <Fact label="Kimler katılabilir">{club.requirement}</Fact>
                <Fact label="Katılım koşulu">{club.joinCondition}</Fact>
                <Fact label="Ne sıklıkla">{club.frequency}</Fact>
                <Fact label="Topluluk odası">{club.room}</Fact>
              </dl>

            </div>
          </aside>

          {/* Sağ: sekmeler */}
          <section className="min-w-0">
            <h2 className="sr-only">Topluluğun içeriği</h2>
            <div
              role="tablist"
              aria-label="Topluluk sayfası bölümleri"
              className="flex gap-6 border-b border-line"
              onKeyDown={(e) => {
                // Sekmeler arasında ok tuşları, Home ve End ile gezinme
                const i = tabs.findIndex((t) => t.id === tab);
                const next =
                  e.key === "ArrowRight" ? (i + 1) % tabs.length
                  : e.key === "ArrowLeft" ? (i - 1 + tabs.length) % tabs.length
                  : e.key === "Home" ? 0
                  : e.key === "End" ? tabs.length - 1
                  : -1;
                if (next < 0) return;
                e.preventDefault();
                setTab(tabs[next].id);
                document.getElementById(`sekme-${tabs[next].id}`)?.focus();
              }}
            >
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  id={`sekme-${t.id}`}
                  aria-selected={tab === t.id}
                  aria-controls={tab === t.id ? `bolum-${t.id}` : undefined}
                  tabIndex={tab === t.id ? 0 : -1}
                  onClick={() => setTab(t.id)}
                  className={cx(
                    "-mb-px border-b-2 pb-3 text-base font-medium transition-colors",
                    tab === t.id ? "border-berry text-ink" : "border-transparent text-muted hover:text-ink-2",
                  )}
                >
                  {t.label}
                  {t.count !== undefined && <span className="ml-1.5 text-muted">{t.count}</span>}
                </button>
              ))}
            </div>

            <div role="tabpanel" id={`bolum-${tab}`} aria-labelledby={`sekme-${tab}`} tabIndex={0}>
            {tab === "events" && (
              <div className="mt-6">
                <div className="flex flex-col gap-3">
                  {upcoming.map((e) => (
                    <div key={e.slug}>
                      <p className="mb-2 text-sm font-semibold text-ink-2">{formatDate(e.date).long}</p>
                      <EventRow event={e} club={club} />
                    </div>
                  ))}
                  {!upcoming.length && (
                    <p className="rounded-2xl border border-dashed border-line px-6 py-8 text-center text-muted">
                      {events
                        ? "Yaklaşan etkinlik yok. Yeni etkinlikler eklendiğinde burada görünecek."
                        : "Önizleme: etkinlikler henüz bu sayfaya bağlanmadı."}
                    </p>
                  )}
                </div>
                {past.length > 0 && (
                  <>
                    <h2 className="mt-10 font-display text-lg font-semibold">Geçmiş etkinlikler</h2>
                    <ul className="mt-3 divide-y divide-line-2">
                      {past.map((e) => (
                        <li key={e.slug} className="flex items-center gap-4 py-3 text-sm">
                          <span className="w-24 text-muted">
                            {formatDate(e.date).day} {formatDate(e.date).month}
                          </span>
                          <span className={cx("flex-1 font-medium", e.cancelled && "text-muted line-through")}>
                            <Link href={`/e/${e.slug}`} className="transition-colors hover:text-berry">
                              {e.title}
                            </Link>
                          </span>
                          {e.cancelled ? <Pill tone="no">İptal edildi</Pill> : <span className="text-muted">{e.registered} kişi kayıtlıydı</span>}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}

            {tab === "news" && (
              <div className="mt-6 flex flex-col gap-3">
                {news?.map((a) =>
                  a.membersOnly && (!isMember || a.body === undefined) ? (
                    <div
                      key={a.title}
                      className="flex items-center gap-4 rounded-2xl border border-dashed border-line bg-soft p-5"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-line-2 text-ink-2">
                        <Icon name="lock" />
                      </span>
                      <div>
                        <p className="font-semibold">Üyelere özel bir duyuru</p>
                        <p className="text-sm text-muted">Topluluğa katılınca okuyabilirsin.</p>
                      </div>
                    </div>
                  ) : (
                    <article key={a.title} className="rounded-2xl border border-line bg-surface p-5">
                      <p className="flex items-center gap-2 text-sm text-muted">
                        {formatDate(a.date).day} {formatDate(a.date).month}
                        {a.membersOnly && <Pill>Yalnızca üyeler</Pill>}
                      </p>
                      <h3 className="mt-1.5 text-lg font-semibold">{a.title}</h3>
                      <p className="mt-1 text-ink-2">{a.body}</p>
                    </article>
                  ),
                )}
                {!news?.length && (
                  <p className="text-muted">{news ? "Henüz duyuru yok" : "Önizleme: duyurular henüz bu sayfaya bağlanmadı."}</p>
                )}
              </div>
            )}

            {tab === "about" && (
              <div className="mt-6 max-w-prose space-y-4 text-base leading-relaxed text-ink-2">
                {club.about.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            )}
            </div>
          </section>
        </div>
      </main>

      {prompt && <AuthPrompt club={club} action="Topluluğa başvurmak" onClose={() => setPrompt(false)} />}

      {applying && (
        <ApplyDialog
          club={club}
          actions={actions}
          onClose={() => setApplying(false)}
        />
      )}

      {loggedIn && onPreview && (
      <PreviewSwitch
        value={status}
        onChange={onPreview}
        options={[
          { value: "none", label: "Ziyaretçi" },
          { value: "pending", label: "Bekliyor" },
          { value: "member", label: "Üye" },
          { value: "rejected", label: "Olumsuz" },
          { value: "admin", label: "Yönetici" },
        ]}
      />
      )}
    </>
  );
}

/* Topluluğun doldurmadığı bilgi gösterilmez */
function Fact({ label, children }: { label: string; children?: string }) {
  if (!children) return null;
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-0.5 text-ink">{children}</dd>
    </div>
  );
}

/* Tek düğmelik işlem: sürerken ikinci kez gönderilmez, hata düğmenin altında yazar */
function useAction(run: () => Promise<void>) {
  const { refresh } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  // Next önceki sayfayı gizli tutar; dönünce eski hata görünmesin diye sayfadan çıkarken silinir.
  useEffect(() => () => setError(null), []);
  const start = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await run();
    } catch (e) {
      if (isApiError(e, "UNAUTHENTICATED")) return void refresh();
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, start, clearError: () => setError(null) };
}

function ActionError({ error }: { error: unknown }) {
  return (
    <p role="alert" className="mt-2 text-sm font-medium text-no empty:hidden">
      {error ? errorText(error) : null}
    </p>
  );
}

function JoinArea({
  status,
  club,
  lastAdmin,
  actions,
  panel,
  today,
  onJoin,
}: {
  status: Membership;
  club: Club;
  lastAdmin: LastAdminBlock | null;
  actions: ClubActions;
  panel: string;
  today: string;
  onJoin: () => void;
}) {
  const needsVerification = useNeedsVerification();
  if ((status === "none" || status === "rejected") && needsVerification)
    return <VerifyFirst action="Topluluğa başvurmak" />;
  if (status === "none")
    return (
      <>
        <button type="button" onClick={onJoin} className={cx(buttonClass("primary", "lg"), "w-full")}>
          Topluluğa katıl
        </button>
        <p className="mt-2.5 text-center text-sm text-muted">
          {club.questions.length > 0 && `Başvuruda ${club.questions.length} kısa soru var. `}Topluluğun yöneticileri onaylayınca üye olursun.
        </p>
      </>
    );
  if (status === "pending") return <PendingBox appliedAt={club.appliedAt} today={today} actions={actions} />;
  if (status === "member") return <MemberBox onLeave={actions.leave} />;
  if (status === "rejected")
    return (
      <div>
        <p className="font-semibold text-no">Başvurun kabul edilmedi</p>
        <p className="mt-1 text-sm text-ink-2">
          İstersen yeniden başvurabilirsin. Bu arada topluluğun herkese açık etkinliklerine katılabilirsin.
        </p>
        <button type="button" onClick={onJoin} className={cx(buttonClass("outline", "lg"), "mt-3 w-full")}>
          Yeniden başvur
        </button>
      </div>
    );
  return <AdminBox panel={panel} known={lastAdmin} onLeave={actions.leave} />;
}

function PendingBox({ appliedAt, today, actions }: { appliedAt?: string; today: string; actions: ClubActions }) {
  const { busy, error, start } = useAction(async () => {
    try {
      await actions.withdraw();
    } catch (e) {
      // Sayfa açıkken başvuru karara bağlanmış: güncel durum gösterilir.
      if (!isApiError(e, "NOT_FOUND")) throw e;
      await actions.reload();
    }
  });
  return (
    <div>
      <p className="font-semibold text-wait">Başvurun bekliyor</p>
      <p className="mt-1 text-sm text-ink-2">
        {appliedAt ? `${sentOn(appliedAt, today)} gönderdin. ` : ""}Sonuç çıkınca bildirim alacaksın.
      </p>
      <button
        type="button"
        onClick={start}
        aria-disabled={busy}
        aria-busy={busy}
        className="mt-3 text-sm font-medium text-ink-2 underline underline-offset-2"
      >
        {busy ? "Geri çekiliyor…" : "Başvuruyu geri çek"}
      </button>
      <ActionError error={error} />
    </div>
  );
}

/*
  Yönetici de topluluktan ayrılabilir; yöneticiliği de biter. Son yönetici kuralına takılıyorsa (plan 3.4)
  nedeni ve ne yapacağı yazılır. Ayrılırken gelen iki kod nedeni tek başına söyler (plan 7.5, hata önceliği).
*/
function AdminBox({ panel, known, onLeave }: { panel: string; known: LastAdminBlock | null; onLeave: () => Promise<void> }) {
  const { busy, error, start, clearError } = useAction(onLeave);
  const block =
    known ?? (isApiError(error, "LAST_ADMIN_CANNOT_LEAVE") || isApiError(error, "LAST_ADMIN_MANAGER") ? (error.code as LastAdminBlock) : null);
  const [asking, setAsking] = useState(false);
  // Vazgeçince odak "Ayrıl" düğmesine döner
  const leaveButton = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  useEffect(() => {
    if (!asking && refocus.current) leaveButton.current?.focus();
    refocus.current = false;
  }, [asking]);
  // Başka sayfada yerine yönetici atayıp dönen kişi baştan başlar
  useEffect(() => () => setAsking(false), []);
  // Hata silinir: "Ayrıl"a yeniden basınca engel sunucuya bir daha sorulur
  const close = () => {
    refocus.current = true;
    clearError();
    setAsking(false);
  };
  const text = block && LAST_ADMIN_TEXT[block];
  return (
    <div>
      <p className="font-semibold text-lead">Bu topluluğun yöneticisisin</p>
      {/* Onay açıkken gizlenir: ekranda tek dolu düğme kalır */}
      {!asking && (
        <div className="mt-3 flex items-center justify-between gap-3">
          <Link href={panel} className={buttonClass("dark", "sm")}>
            Yönetim paneli
          </Link>
          <button
            ref={leaveButton}
            type="button"
            onClick={() => setAsking(true)}
            className="h-9 rounded-full px-3 text-sm font-medium text-ink-2 underline underline-offset-2 transition-colors hover:bg-line-2"
          >
            Ayrıl
          </button>
        </div>
      )}
      {asking &&
        (text ? (
          <div role="alert" className="mt-3">
            <p className="font-semibold">Şu an ayrılamazsın</p>
            <p className="mt-1 text-sm text-ink-2">{text.leave}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href={panel === "/yonetim" ? panel : `${panel}/yoneticiler`} className={buttonClass("outline", "sm")}>
                Yöneticilere git
              </Link>
              <button type="button" autoFocus onClick={close} className={buttonClass("ghost", "sm")}>
                Tamam
              </button>
            </div>
          </div>
        ) : (
          <div
            role="alertdialog"
            aria-labelledby="admin-leave-title"
            aria-describedby="admin-leave-detail"
            className="mt-3"
          >
            <p id="admin-leave-title" className="font-semibold">
              Topluluktan ayrılmak istediğine emin misin?
            </p>
            <p id="admin-leave-detail" className="mt-1 text-sm text-ink-2">
              Yöneticiliğin de biter. Tekrar katılmak istersen yeniden başvurman gerekir.
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={start} aria-disabled={busy} aria-busy={busy} className={buttonClass("dark", "sm")}>
                {busy ? "Ayrılıyorsun…" : "Evet, ayrıl"}
              </button>
              <button type="button" autoFocus onClick={close} className={buttonClass("ghost", "sm")}>
                Vazgeç
              </button>
            </div>
            <ActionError error={error} />
          </div>
        ))}
    </div>
  );
}

/* "Bugün" ya da "3 Aralık tarihinde"; ek uyumuyla uğraşmamak için "tarihinde" denir. */
function sentOn(iso: string, today: string) {
  if (iso === today) return "Bugün";
  const d = formatDate(iso);
  return `${d.day} ${d.month} tarihinde`;
}

/* Topluluktan ayrılmak geri alınamaz bir işlem: önce onay */
function MemberBox({ onLeave }: { onLeave: () => Promise<void> }) {
  const { busy, error, start, clearError } = useAction(onLeave);
  const [confirming, setConfirming] = useState(false);
  if (confirming)
    return (
      <div role="alertdialog" aria-labelledby="leave-title">
        <p id="leave-title" className="font-semibold">
          Topluluktan ayrılmak istediğine emin misin?
        </p>
        <p className="mt-1 text-sm text-ink-2">Tekrar katılmak istersen yeniden başvurman gerekir.</p>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={start} aria-disabled={busy} aria-busy={busy} className={buttonClass("dark", "sm")}>
            {busy ? "Ayrılıyorsun…" : "Evet, ayrıl"}
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => {
              clearError();
              setConfirming(false);
            }}
            className={buttonClass("ghost", "sm")}
          >
            Vazgeç
          </button>
        </div>
        <ActionError error={error} />
      </div>
    );
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="flex items-center gap-2 font-semibold text-ok">
        <Icon name="check" /> Bu topluluğun üyesisin
      </p>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="h-9 rounded-full px-3 text-sm font-medium text-ink-2 underline underline-offset-2 transition-colors hover:bg-line-2"
      >
        Ayrıl
      </button>
    </div>
  );
}

function ApplyDialog({ club, actions, onClose }: { club: Club; actions: ClubActions; onClose: () => void }) {
  const { refresh } = useSession();
  useEscape(onClose);
  const box = useRef<HTMLDivElement>(null);
  useDialogFocus(box);
  // Plan 13.1, karar #1: topluluk 0-5 soru ekler, hepsi zorunlu. Sorusu olmayan toplulukta hiçbir şey sorulmaz.
  const questions = club.questions;
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const next = validateAnswers(questions, values);
    setErrors(next);
    const firstBad = questions.find((q) => next[q.id]);
    if (firstBad) {
      document.getElementById(`cevap-${firstBad.id}`)?.focus();
      return;
    }
    setSending(true);
    setProblem("");
    try {
      await actions.apply(values);
      onClose();
    } catch (err) {
      await onFail(err);
    } finally {
      setSending(false);
    }
  };

  const onFail = async (err: unknown) => {
    if (isApiError(err, "UNAUTHENTICATED")) {
      onClose();
      return refresh();
    }
    setProblem(errorText(err));
    const answered = isApiError(err, "MEMBERSHIP_ALREADY_PENDING") || isApiError(err, "MEMBERSHIP_ALREADY_MEMBER");
    if (!answered && !isApiError(err, "VALIDATION_ERROR")) return;
    const fresh = await actions.reload().catch(() => null);
    if (!fresh) return;
    // Başka sekmede başvurulmuş: pencerenin arkasındaki kart güncel durumu gösterir.
    if (answered) return onClose();
    // Pencere açıkken sorular değiştiyse yenileri gelir; aynı kalan sorunun cevabı durur.
    const same = JSON.stringify(fresh.questions) === JSON.stringify(questions);
    if (!same) setProblem("Topluluk başvuru sorularını değiştirdi. Yeni soruları getirdik, cevaplarını kontrol edip tekrar gönder.");
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-ink/30 sm:place-items-center" onClick={onClose}>
      <div
        ref={box}
        role="dialog"
        aria-modal
        aria-labelledby="apply-title"
        aria-describedby="apply-lead"
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-surface p-6 sm:rounded-3xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3">
          <ClubMark club={club} />
          <div>
            <p className="text-sm text-muted">{club.short}</p>
            <h2 id="apply-title" className="text-xl font-semibold">
              Katılım başvurusu
            </h2>
          </div>
        </div>
        <p id="apply-lead" className="mt-4 text-ink-2">
          {questions.length
            ? "Topluluğun yöneticileri cevaplarına bakıp başvurunu karara bağlar. Kısa cevaplar yeterli."
            : "Bu topluluk başvuruda soru sormuyor. Başvurun, adınla birlikte topluluğun yöneticilerine iletilir."}
        </p>
        <form noValidate className="mt-5 space-y-5" onSubmit={onSubmit}>
          {questions.map((q, i) => (
            <AnswerField
              key={q.id}
              question={q}
              number={questions.length > 1 ? i + 1 : undefined}
              value={values[q.id] ?? ""}
              error={errors[q.id]}
              onChange={(v) => setValues((s) => ({ ...s, [q.id]: v }))}
              // Alan terk edilince yalnızca yazılmış cevap denetlenir; boş cevap gönderirken uyarılır.
              onBlur={() => {
                const v = values[q.id] ?? "";
                if (v.trim() || errors[q.id]) setErrors((s) => ({ ...s, [q.id]: validateAnswer(v) }));
              }}
            />
          ))}
          <p className="text-sm text-muted">
            {questions.length > 0 &&
              "Cevaplarını yalnızca bu topluluğun yöneticileri görür. Sağlık, din ya da siyasi görüş gibi hassas bilgileri yazma. "}
            {PREVIEW && "Önizleme: başvuru sunucuya gönderilmez, durum yalnızca bu sayfada değişir."}
          </p>
          <p role="alert" className="text-sm font-medium text-no empty:hidden">
            {problem}
          </p>
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className={buttonClass("ghost")}>
              Vazgeç
            </button>
            {/* disabled yerine aria-disabled: gönderilirken odak düğmede kalır */}
            <button type="submit" aria-disabled={sending} aria-busy={sending} className={buttonClass("primary")}>
              {sending ? "Gönderiliyor…" : "Başvuruyu gönder"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* Başvurudaki tek soru: görünür etiket, cevap alanı, satır içi hata ve karakter sayacı */
function AnswerField({
  question,
  number,
  value,
  error,
  onChange,
  onBlur,
}: {
  question: ApplicationQuestion;
  number?: number;
  value: string;
  error?: string;
  onChange: (v: string) => void;
  onBlur: () => void;
}) {
  const id = `cevap-${question.id}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {number !== undefined && <span className="tabular-nums">{number}. </span>}
        {question.text}
      </label>
      <textarea
        id={id}
        rows={3}
        required
        maxLength={ANSWER_MAX_LENGTH}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        aria-invalid={!!error}
        aria-describedby={cx(error && `${id}-hata`, `${id}-sayac`)}
        className={cx(
          "min-h-24 w-full resize-y rounded-xl border bg-surface px-4 py-3 text-base transition-[border-color]",
          error ? "border-no" : "border-field",
        )}
      />
      <div className="flex items-start justify-between gap-3">
        {error ? (
          <p id={`${id}-hata`} className="text-sm font-medium text-no">
            {error}
          </p>
        ) : (
          <span />
        )}
        <p id={`${id}-sayac`} className="shrink-0 text-sm text-muted tabular-nums">
          {value.length}/{ANSWER_MAX_LENGTH}
          <span className="sr-only"> karakter</span>
        </p>
      </div>
    </div>
  );
}
