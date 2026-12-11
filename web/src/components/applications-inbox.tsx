"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useClubApplications } from "./admin-shell";
import { Icon, Pill, buttonClass, cx } from "./ui";
import type { Application, ApplicationStatus, Club } from "@/lib/types";
import { formatDate } from "@/lib/format";
import { TODAY } from "@/mocks/data";

/*
  Başvurular (US-05): tek listede bekleyenler, karar verilince listeden çıkar ve
  "Karara bağlananlar"a geçer. Karara bağlanmış başvuruda düğme yoktur (tekrar işlem engeli).
  Örnek: karar yalnızca bu sayfada değişir, sunucuya gitmez.
*/
type View = "pending" | "decided";

function shortDate(iso: string) {
  const f = formatDate(iso);
  return `${f.day} ${f.month}`;
}

export function ApplicationsInbox({ club }: { club: Club }) {
  const [apps, setApps] = useClubApplications();
  const [view, setView] = useState<View>("pending");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Dar ekranda liste ile ayrıntı aynı anda görünmez.
  const [detailOpen, setDetailOpen] = useState(false);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState("");
  const detailRef = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  // Dar ekranda liste gizlenince odak ayrıntıya geçer; geri dönünce seçili satıra döner.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (!window.matchMedia("(max-width: 1023px)").matches) return;
    if (detailOpen) detailRef.current?.focus();
    else if (selectedId) document.getElementById(`basvuru-${selectedId}`)?.focus();
  }, [detailOpen, selectedId]);

  const pending = apps.filter((a) => a.status === "pending").sort((a, b) => a.appliedAt.localeCompare(b.appliedAt));
  const decided = apps
    .filter((a) => a.status !== "pending")
    .sort((a, b) => (b.decidedAt ?? "").localeCompare(a.decidedAt ?? ""));
  const list = view === "pending" ? pending : decided;
  const selected = list.find((a) => a.id === selectedId) ?? list[0];

  const switchView = (v: View) => {
    setView(v);
    setSelectedId(null);
    setDetailOpen(false);
    setChecked(new Set());
  };

  const decide = (ids: string[], status: Exclude<ApplicationStatus, "pending">) => {
    const names = apps.filter((a) => ids.includes(a.id)).map((a) => a.applicant);
    setApps((all) => all.map((a) => (ids.includes(a.id) ? { ...a, status, decidedAt: TODAY } : a)));
    setChecked(new Set());
    setSelectedId(pending.find((a) => !ids.includes(a.id))?.id ?? null);
    setDetailOpen(false);
    const who = names.length === 1 ? names[0] : `${names.length} kişi`;
    setMessage(status === "approved" ? `${who} kulübe kabul edildi.` : `${who} için başvuru kabul edilmedi.`);
  };

  const toggle = (id: string) =>
    setChecked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const allChecked = pending.length > 0 && checked.size === pending.length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Başvuruları süz" className="flex gap-1 rounded-full bg-line-2 p-1">
          {(
            [
              { v: "pending", label: "Bekleyenler", count: pending.length },
              { v: "decided", label: "Karara bağlananlar", count: decided.length },
            ] as const
          ).map((o) => (
            <button
              key={o.v}
              type="button"
              aria-pressed={view === o.v}
              onClick={() => switchView(o.v)}
              className={cx(
                "h-9 rounded-full px-4 text-sm font-medium transition-colors",
                view === o.v ? "bg-surface text-ink" : "text-ink-2 hover:text-ink",
              )}
            >
              {o.label} <span className="text-muted tabular-nums">{o.count}</span>
            </button>
          ))}
        </div>
        <p role="status" className="text-sm font-medium text-ok">
          {message}
        </p>
      </div>

      {list.length === 0 ? (
        <EmptyState view={view} club={club} onSwitch={() => switchView(view === "pending" ? "decided" : "pending")} />
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[340px_1fr] lg:items-start">
          {/* Liste */}
          <section aria-label="Başvuru listesi" className={cx(detailOpen && "max-lg:hidden")}>
            {view === "pending" && (
              <div className="mb-3 flex min-h-11 flex-wrap items-center justify-between gap-2">
                <label className="flex h-11 items-center gap-3 px-3 text-sm font-medium text-ink-2">
                  <input
                    type="checkbox"
                    checked={allChecked}
                    onChange={() => setChecked(allChecked ? new Set() : new Set(pending.map((a) => a.id)))}
                    className="size-5 accent-berry"
                  />
                  Tümünü seç
                </label>
                {checked.size > 0 && (
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => setChecked(new Set())} className={buttonClass("ghost", "sm")}>
                      Seçimi kaldır
                    </button>
                    <button
                      type="button"
                      onClick={() => decide([...checked], "approved")}
                      className={buttonClass("dark", "sm")}
                    >
                      {checked.size} başvuruyu kabul et
                    </button>
                  </div>
                )}
              </div>
            )}
            <ul className="flex flex-col gap-2">
              {list.map((a, i) => {
                const active = a.id === selected?.id;
                return (
                  <li
                    key={a.id}
                    className={cx(
                      "stagger flex items-stretch rounded-2xl border transition-colors",
                      active ? "border-line lg:border-ink-2 lg:bg-soft" : "border-line",
                    )}
                    style={{ "--i": i } as React.CSSProperties}
                  >
                    {view === "pending" && (
                      <label className="flex w-11 shrink-0 items-start justify-center pt-4">
                        <span className="sr-only">{a.applicant} başvurusunu seç</span>
                        <input
                          type="checkbox"
                          checked={checked.has(a.id)}
                          onChange={() => toggle(a.id)}
                          className="size-5 accent-berry"
                        />
                      </label>
                    )}
                    <button
                      type="button"
                      id={`basvuru-${a.id}`}
                      aria-current={active ? "true" : undefined}
                      onClick={() => {
                        setSelectedId(a.id);
                        setDetailOpen(true);
                      }}
                      className={cx(
                        "flex min-w-0 flex-1 items-start gap-3 rounded-2xl py-3 pr-4 text-start transition-colors hover:bg-soft",
                        view === "pending" ? "pl-1" : "pl-4",
                      )}
                    >
                      <Avatar initials={a.initials} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate font-semibold">{a.applicant}</span>
                          <span className="shrink-0 text-xs text-muted">
                            {shortDate(view === "pending" ? a.appliedAt : (a.decidedAt ?? a.appliedAt))}
                          </span>
                        </span>
                        {view === "pending" ? (
                          <span className="mt-0.5 line-clamp-1 text-sm text-ink-2">
                            {a.answers.find((x) => x.answer)?.answer ?? a.note ?? "Cevap yok"}
                          </span>
                        ) : (
                          <span className="mt-1.5 block">
                            <StatusPill status={a.status} />
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Ayrıntı */}
          {selected && (
            <section
              ref={detailRef}
              tabIndex={-1}
              aria-label={`${selected.applicant} başvurusu`}
              className={cx("rounded-2xl border border-line p-5 outline-none sm:p-6", !detailOpen && "max-lg:hidden")}
            >
              <button
                type="button"
                onClick={() => setDetailOpen(false)}
                className={cx(buttonClass("ghost", "sm"), "-mt-1 -ml-2 mb-3 lg:hidden")}
              >
                <Icon name="back" />
                Başvuru listesi
              </button>
              <Detail key={selected.id} app={selected} club={club} onDecide={decide} />
            </section>
          )}
        </div>
      )}

      <p className="mt-8 text-xs text-muted">
        Önizleme: kararlar yalnızca bu sayfada değişir, sunucuya gönderilmez. Başvuranın yalnızca adı görünür;
        e-posta ve telefon yöneticilere gösterilmez.
      </p>
    </div>
  );
}

function Detail({
  app,
  club,
  onDecide,
}: {
  app: Application;
  club: Club;
  onDecide: (ids: string[], status: "approved" | "rejected") => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const current = new Set(club.questions.map((q) => q.text));

  return (
    <div>
      <div className="flex items-center gap-3">
        <Avatar initials={app.initials} large />
        <div className="min-w-0">
          <h2 className="text-xl font-semibold">{app.applicant}</h2>
          <p className="text-sm text-muted">{formatDate(app.appliedAt).long} başvurdu</p>
        </div>
      </div>

      <dl className="mt-6 divide-y divide-line-2 border-y border-line-2">
        {app.answers.map((x) => (
          <div key={x.question} className="py-4">
            <dt className="text-sm font-semibold text-ink-2">{x.question}</dt>
            {!current.has(x.question) && (
              <p className="mt-0.5 text-xs text-muted">Bu soru sonradan değişti. Başvuru anındaki metin gösteriliyor.</p>
            )}
            <dd className={cx("mt-1.5", x.answer ? "text-ink" : "text-muted")}>{x.answer || "Boş bıraktı"}</dd>
          </div>
        ))}
        {app.note !== undefined && (
          <div className="py-4">
            <dt className="text-sm font-semibold text-ink-2">Kulübe not</dt>
            <dd className={cx("mt-1.5", app.note ? "text-ink" : "text-muted")}>{app.note || "Boş bıraktı"}</dd>
          </div>
        )}
        {!app.answers.length && app.note === undefined && (
          <p className="py-4 text-muted">Bu başvuruda soru ya da not yok.</p>
        )}
      </dl>

      {app.status === "pending" ? (
        confirming ? (
          <div role="alertdialog" aria-labelledby="reject-title" aria-describedby="reject-desc" className="mt-5">
            <p id="reject-title" className="font-semibold">
              {app.applicant} kabul edilmesin mi?
            </p>
            <p id="reject-desc" className="mt-1 text-sm text-ink-2">
              Bildirim alır. Karar bu başvuru için değiştirilemez, ama isterse daha sonra yeniden başvurabilir.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => onDecide([app.id], "rejected")} className={buttonClass("dark", "sm")}>
                Evet, kabul etme
              </button>
              <button type="button" autoFocus onClick={() => setConfirming(false)} className={buttonClass("ghost", "sm")}>
                Vazgeç
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" onClick={() => onDecide([app.id], "approved")} className={buttonClass("primary")}>
              <Icon name="check" />
              Kabul et
            </button>
            <button type="button" onClick={() => setConfirming(true)} className={buttonClass("outline")}>
              Kabul etme
            </button>
          </div>
        )
      ) : (
        <div className="mt-5">
          <StatusPill status={app.status} />
          <p className="mt-2 text-sm text-ink-2">
            {app.decidedAt && `${shortDate(app.decidedAt)} tarihinde karara bağlandı. `}
            {app.status === "approved"
              ? "Artık kulübün üyesi."
              : "Bu başvuru için karar değiştirilemez; kişi isterse yeniden başvurabilir."}
          </p>
        </div>
      )}
    </div>
  );
}

function EmptyState({ view, club, onSwitch }: { view: View; club: Club; onSwitch: () => void }) {
  return (
    <div className="mt-6 flex flex-col items-center rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-line-2 text-ink-2">
        <Icon name="inbox" className="size-5" />
      </span>
      <h2 className="mt-4 text-lg font-semibold">
        {view === "pending" ? "Bekleyen başvuru yok" : "Henüz karara bağlanan başvuru yok"}
      </h2>
      <p className="mt-1 max-w-sm text-sm text-ink-2">
        {view === "pending"
          ? "Yeni başvurular geldiğinde burada görünecek ve bildirim alacaksın."
          : "Kabul ettiğin ya da reddettiğin başvurular burada listelenir."}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={onSwitch} className={buttonClass("outline", "sm")}>
          {view === "pending" ? "Karara bağlananlara bak" : "Bekleyenlere bak"}
        </button>
        {view === "pending" && (
          <Link href={`/yonetim/${club.slug}/basvuru-sorulari`} className={buttonClass("ghost", "sm")}>
            Başvuru sorularını düzenle
          </Link>
        )}
      </div>
    </div>
  );
}

function StatusPill({ status }: { status: ApplicationStatus }) {
  if (status === "approved") return <Pill tone="ok">Kabul edildi</Pill>;
  if (status === "rejected") return <Pill tone="no">Kabul edilmedi</Pill>;
  return <Pill tone="wait">Bekliyor</Pill>;
}

function Avatar({ initials, large }: { initials: string; large?: boolean }) {
  return (
    <span
      aria-hidden
      className={cx(
        "grid shrink-0 place-items-center rounded-full bg-line-2 font-semibold text-ink-2",
        large ? "size-12 text-base" : "size-9 text-xs",
      )}
    >
      {initials}
    </span>
  );
}
