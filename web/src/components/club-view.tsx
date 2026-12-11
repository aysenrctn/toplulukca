"use client";

import { useRef, useState } from "react";
import { EventRow } from "./event-row";
import { AnswerField } from "./answer-field";
import { PreviewSwitch } from "./preview-switch";
import { AuthPrompt, useDialogFocus, useEscape, useSession } from "./session";
import { ButtonLink, ClubMark, Icon, Pill, buttonClass, cx, tintBg } from "./ui";
import type { Announcement, ApplicationQuestion, Club, Event, Membership } from "@/lib/types";
import { validateAnswer } from "@/lib/applications";
import { formatDate } from "@/lib/format";
import { TODAY, applicationsOfClub } from "@/mocks/data";

type Tab = "events" | "news" | "about";

export function ClubView({
  club,
  events,
  news,
}: {
  club: Club;
  events: Event[];
  news: Announcement[];
}) {
  const { loggedIn } = useSession();
  const [rawStatus, setStatus] = useState<Membership>(club.membership);
  const [prompt, setPrompt] = useState(false);
  // Ziyaretçi için kişisel durum yok.
  const status: Membership = loggedIn ? rawStatus : "none";
  const shown = loggedIn ? events : events.map((e) => ({ ...e, registration: "none" as const }));
  const [tab, setTab] = useState<Tab>("events");
  const [applying, setApplying] = useState(false);

  const isMember = status === "member" || status === "admin";
  const upcoming = shown.filter((e) => e.date >= TODAY);
  const past = shown.filter((e) => e.date < TODAY);

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "events", label: "Etkinlikler", count: upcoming.length },
    { id: "news", label: "Duyurular", count: news.length },
    { id: "about", label: "Hakkında" },
  ];

  return (
    <>
      <div className={cx("texture-lines h-36 sm:h-44", tintBg[club.tint])} />

      <main className="mx-auto grid max-w-6xl gap-10 px-5 pb-24 lg:grid-cols-[330px_1fr]">
        {/* Sol: kulüp kartı */}
        <aside className="-mt-14 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-line bg-surface p-6">
            <div className="-mt-16 mb-4">
              <span className="inline-block rounded-[32px] border-4 border-surface">
                <ClubMark club={club} size="xl" />
              </span>
            </div>
            <h1 className="text-[26px] leading-tight font-semibold">{club.name}</h1>
            <p className="mt-2 text-sm text-muted">
              {club.category}, {club.members} üye
            </p>
            <p className="mt-4 text-ink-2">{club.summary}</p>

            <div className="mt-6">
              <JoinArea
                status={status}
                club={club}
                onJoin={() => (loggedIn ? setApplying(true) : setPrompt(true))}
                onWithdraw={() => setStatus("none")}
              />
            </div>

            <dl className="mt-6 space-y-3 border-t border-line-2 pt-5 text-sm">
              <Fact label="Kimler katılabilir">{club.requirement}</Fact>
              <Fact label="Ne sıklıkla">{club.frequency}</Fact>
              <Fact label="Kulüp odası">{club.room}</Fact>
            </dl>

            <div className="mt-6 border-t border-line-2 pt-5">
              <h2 className="font-display text-base font-semibold">Yönetim kurulu</h2>
              <ul className="mt-3 space-y-2.5">
                {club.board.map((b) => (
                  <li key={b.name} className="flex items-center gap-3 text-sm">
                    <span className="grid size-8 place-items-center rounded-full bg-line-2 text-xs font-semibold text-ink-2">
                      {b.name.split(" ").map((p) => p[0]).join("")}
                    </span>
                    <span>
                      <span className="font-semibold">{b.name}</span>
                      <span className="block text-xs text-muted">{b.role}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>

        {/* Sağ: sekmeler */}
        <section className="lg:pt-8">
          <h2 className="sr-only">Kulübün içeriği</h2>
          <div
            role="tablist"
            aria-label="Kulüp sayfası bölümleri"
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
                aria-controls={`bolum-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1}
                onClick={() => setTab(t.id)}
                className={cx(
                  "-mb-px border-b-2 pb-3 text-[15px] font-medium transition-colors",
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
                    <EventRow event={e} />
                  </div>
                ))}
                {!upcoming.length && (
                  <p className="rounded-2xl border border-dashed border-line px-6 py-8 text-center text-muted">
                    Yaklaşan etkinlik yok. Yeni etkinlikler eklendiğinde burada görünecek.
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
                          {e.title}
                        </span>
                        {e.cancelled ? <Pill tone="no">İptal edildi</Pill> : <span className="text-muted">{e.registered} kişi katıldı</span>}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}

          {tab === "news" && (
            <div className="mt-6 flex flex-col gap-3">
              {news.map((a) =>
                a.membersOnly && !isMember ? (
                  <div
                    key={a.title}
                    className="flex items-center gap-4 rounded-2xl border border-dashed border-line bg-soft p-5"
                  >
                    <span className="grid size-10 place-items-center rounded-full bg-line-2 text-ink-2">
                      <Icon name="lock" />
                    </span>
                    <div>
                      <p className="font-semibold">Üyelere özel bir duyuru</p>
                      <p className="text-sm text-muted">Kulübe katılınca okuyabilirsin.</p>
                    </div>
                  </div>
                ) : (
                  <article key={a.title} className="rounded-2xl border border-line bg-surface p-5">
                    <p className="flex items-center gap-2 text-xs text-muted">
                      {formatDate(a.date).day} {formatDate(a.date).month}
                      {a.membersOnly && <Pill>Yalnızca üyeler</Pill>}
                    </p>
                    <h3 className="mt-1.5 text-lg font-semibold">{a.title}</h3>
                    <p className="mt-1 text-ink-2">{a.body}</p>
                  </article>
                ),
              )}
              {!news.length && <p className="text-muted">Henüz duyuru yok</p>}
            </div>
          )}

          {tab === "about" && (
            <div className="mt-6 max-w-prose space-y-4 text-[16px] leading-relaxed text-ink-2">
              {club.about.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          )}
          </div>
        </section>
      </main>

      {prompt && <AuthPrompt club={club} action="Kulübe başvurmak" onClose={() => setPrompt(false)} />}

      {applying && (
        <ApplyDialog
          club={club}
          onClose={() => setApplying(false)}
          onSend={() => {
            setApplying(false);
            setStatus("pending");
          }}
        />
      )}

      {loggedIn && (
      <PreviewSwitch
        value={status}
        onChange={setStatus}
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

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-ink">{children}</dd>
    </div>
  );
}

function JoinArea({
  status,
  club,
  onJoin,
  onWithdraw,
}: {
  status: Membership;
  club: Club;
  onJoin: () => void;
  onWithdraw: () => void;
}) {
  if (status === "none")
    return (
      <>
        <button type="button" onClick={onJoin} className={cx(buttonClass("primary", "lg"), "w-full")}>
          Kulübe katıl
        </button>
        <p className="mt-2.5 text-center text-xs text-muted">
          {club.questions.length > 0 && `Başvuruda ${club.questions.length} kısa soru var. `}Yönetim kurulu onaylayınca üye olursun.
        </p>
      </>
    );
  if (status === "pending")
    return (
      <div>
        <p className="font-semibold text-wait">Başvurun bekliyor</p>
        <p className="mt-1 text-sm text-ink-2">3 Aralık&apos;ta gönderdin. Sonuç çıkınca bildirim alacaksın.</p>
        <button type="button" onClick={onWithdraw} className="mt-3 text-sm font-medium text-ink-2 underline underline-offset-2">
          Başvuruyu geri çek
        </button>
      </div>
    );
  if (status === "member") return <MemberBox onLeave={onWithdraw} />;
  if (status === "rejected")
    return (
      <div>
        <p className="font-semibold text-no">Başvurun kabul edilmedi</p>
        <p className="mt-1 text-sm text-ink-2">
          İstersen yeniden başvurabilirsin. Bu arada kulübün herkese açık etkinliklerine katılabilirsin.
        </p>
        <button type="button" onClick={onJoin} className={cx(buttonClass("primary", "lg"), "mt-3 w-full")}>
          Yeniden başvur
        </button>
      </div>
    );
  const waiting = applicationsOfClub(club.slug).filter((a) => a.status === "pending").length;
  return (
    <div>
      <p className="font-semibold text-lead">Bu kulübün yöneticisisin</p>
      <p className="mt-1 text-sm text-ink-2">
        {waiting ? `${waiting} başvuru kararını bekliyor.` : "Bekleyen başvuru yok."}
      </p>
      <ButtonLink href={`/yonetim/${club.slug}/basvurular`} variant="dark" size="sm" className="mt-3">
        Başvurulara bak
      </ButtonLink>
    </div>
  );
}

/* Kulüpten ayrılmak geri alınamaz bir işlem: önce onay */
function MemberBox({ onLeave }: { onLeave: () => void }) {
  const [confirming, setConfirming] = useState(false);
  if (confirming)
    return (
      <div role="alertdialog" aria-labelledby="leave-title">
        <p id="leave-title" className="font-semibold">
          Kulüpten ayrılmak istediğine emin misin?
        </p>
        <p className="mt-1 text-sm text-ink-2">Tekrar katılmak istersen yeniden başvurman gerekir.</p>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={onLeave} className={buttonClass("dark", "sm")}>
            Evet, ayrıl
          </button>
          <button type="button" autoFocus onClick={() => setConfirming(false)} className={buttonClass("ghost", "sm")}>
            Vazgeç
          </button>
        </div>
      </div>
    );
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="flex items-center gap-2 font-semibold text-ok">
        <Icon name="check" /> Bu kulübün üyesisin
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

function ApplyDialog({ club, onClose, onSend }: { club: Club; onClose: () => void; onSend: () => void }) {
  useEscape(onClose);
  const box = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  useDialogFocus(box);
  // Kulübün sorusu yoksa yalnızca isteğe bağlı kısa bir not istenir.
  const questions: ApplicationQuestion[] = club.questions.length
    ? club.questions
    : [{ id: "not", text: "Kulübe kısa bir not", required: false }];
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);

  const check = (q: ApplicationQuestion) =>
    setErrors((e) => ({ ...e, [q.id]: validateAnswer(q, values[q.id] ?? "") }));

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = Object.fromEntries(questions.map((q) => [q.id, validateAnswer(q, values[q.id] ?? "")]));
    setErrors(next);
    const firstBad = questions.find((q) => next[q.id]);
    if (firstBad) {
      form.current?.querySelector<HTMLTextAreaElement>(`#cevap-${firstBad.id}`)?.focus();
      return;
    }
    setSending(true);
    // Örnek gecikme: gerçek istek gelince kaldırılacak
    setTimeout(onSend, 600);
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
        <p id="apply-lead" className="mt-4 text-sm text-ink-2">
          {club.questions.length
            ? "Yönetim kurulu cevaplarına bakıp başvurunu onaylar. Kısa cevaplar yeterli."
            : "Bu kulüp başvuruda soru sormuyor. İstersen kendini kısaca tanıtabilirsin."}
        </p>

        <form ref={form} noValidate data-endpoint="" className="mt-6 space-y-5" onSubmit={onSubmit}>
          {questions.map((q, i) => (
            <AnswerField
              key={q.id}
              question={q}
              number={club.questions.length > 1 ? i + 1 : undefined}
              value={values[q.id] ?? ""}
              error={errors[q.id]}
              onChange={(v) => setValues((s) => ({ ...s, [q.id]: v }))}
              onBlur={() => check(q)}
            />
          ))}
          <p className="text-xs text-muted">
            Cevaplarını yalnızca bu kulübün yöneticileri görür. Önizleme: başvuru henüz bir sunucuya gönderilmez,
            durum yalnızca bu sayfada değişir.
          </p>
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className={buttonClass("ghost")}>
              Vazgeç
            </button>
            <button type="submit" disabled={sending} aria-busy={sending} className={buttonClass("primary")}>
              {sending ? "Gönderiliyor…" : "Başvuruyu gönder"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
