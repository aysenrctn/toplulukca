"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { AdminEvent, EventRegistration, PanelEvent } from "@/lib/admin-types";
import {
  BRING_MAX_LENGTH,
  PROGRAM_MAX_STEPS,
  STEP_MAX_LENGTH,
  cleanProgram,
  sameEvent,
  shortDate,
  validateEvent,
  validateProgram,
  type DraftStep,
  type EventDraft,
  type Now,
} from "@/lib/admin";
import { isApiError } from "@/lib/api-errors";
import { dayOf, formatDate, timeOf } from "@/lib/format";
import {
  cancelEvent,
  createEvent,
  eventChanges,
  eventFieldOf,
  eventPath,
  loadEvent,
  loadEvents,
  loadRegistrations,
  loadRoll,
  markAttendance,
  publishEvent,
  saveEvent,
} from "@/lib/manage-events";
import { useLoad } from "@/lib/use-load";
import { TODAY } from "@/mocks/today";
import { Icon, cx } from "../ui";
import { ActionError, useAction } from "../use-action";
import { newId, samplePanelEvent, useCommunity, useOverview, usePanel, useSlug } from "./store";
import { downloadRegistrations } from "./documents";
import {
  Avatar,
  Confirm,
  Empty,
  Facts,
  Filter,
  LoadFailed,
  PageHead,
  Panel,
  RadioField,
  Ring,
  Search,
  Skeletons,
  Split,
  Table,
  TextArea,
  TextField,
  btn,
  focusFirst,
  matches,
  rowLink,
  td,
  useNotice,
} from "./ui";

export const registeredText = (e: PanelEvent) =>
  e.status === "DRAFT" ? "Yayında değil" : `${e.registered}${e.capacity ? ` / ${e.capacity}` : ""}`;

function statusText(e: PanelEvent) {
  if (e.status === "CANCELLED") return "İptal edildi";
  if (e.status === "DRAFT") return "Taslak";
  return { UPCOMING: "Yayında", TODAY: "Bugün", ONGOING: "Sürüyor", PAST: "Bitti" }[e.phase];
}

/* Yoklama etkinlik günü açılır, sonra da düzeltilebilir (ATTENDANCE_NOT_OPEN) */
const rollOpen = (e: PanelEvent) => e.status === "PUBLISHED" && e.phase !== "UPCOMING";
const rollName = (e: PanelEvent) => (rollOpen(e) ? "Yoklama" : "Kayıtlar");
const placeText = (e: PanelEvent) => (e.locationType === "ONLINE" ? "Çevrim içi" : e.location);

export function LiveEventList() {
  const { data, error, retry } = useLoad(useSlug(), loadEvents);
  return <EventListView events={data} failed={error ? <LoadFailed error={error} onRetry={retry} /> : undefined} />;
}

/* Tasarım incelemesi: örnek veri */
export function EventList() {
  return <EventListView events={useCommunity().community.events.map(samplePanelEvent)} />;
}

function EventListView({ events, failed }: { /** Okunana kadar boş */ events?: PanelEvent[]; failed?: ReactNode }) {
  const { base } = usePanel();
  const [when, setWhen] = useState<"upcoming" | "past">("upcoming");
  const byTime = (a: PanelEvent, b: PanelEvent) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start);
  const upcoming = events?.filter((e) => e.phase !== "PAST").sort(byTime);
  const past = events?.filter((e) => e.phase === "PAST").sort((a, b) => byTime(b, a));
  const list = when === "upcoming" ? upcoming : past;

  return (
    <>
      <PageHead title="Etkinlikler">
        <Link href={`${base}/etkinlikler/yeni`} className={btn("main")}>
          Yeni etkinlik
        </Link>
      </PageHead>
      <Filter
        label="Etkinlik zamanı"
        value={when}
        onChange={setWhen}
        options={[
          { value: "upcoming", label: "Yaklaşan", count: upcoming?.length },
          { value: "past", label: "Geçmiş", count: past?.length },
        ]}
      />
      {failed ? (
        <div className="mt-6">{failed}</div>
      ) : !list ? (
        <Skeletons label="Etkinlikler yükleniyor" />
      ) : list.length ? (
        <div className="mt-6">
          <Table label="Etkinlikler" head={["Etkinlik", "Tarih", "Durum", "Kayıtlı", ""]}>
            {list.map((e) => (
              <tr key={e.id}>
                <td className={cx(td, "min-w-52")}>
                  <Link href={`${base}/etkinlikler/${e.id}`} className={rowLink}>
                    {e.title}
                  </Link>
                  <span className="mt-0.5 block text-sm text-muted">{placeText(e)}</span>
                </td>
                <td className={cx(td, "whitespace-nowrap tabular-nums")}>
                  {shortDate(e.date)} {e.start}
                </td>
                <td className={cx(td, "whitespace-nowrap")}>{statusText(e)}</td>
                <td className={cx(td, "whitespace-nowrap tabular-nums")}>{registeredText(e)}</td>
                <td className={cx(td, "whitespace-nowrap")}>
                  {e.status === "PUBLISHED" && (
                    <Link href={`${base}/etkinlikler/${e.id}/kayitlar`} className={rowLink}>
                      {rollName(e)}
                      <span className="sr-only">: {e.title}</span>
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        </div>
      ) : (
        <p className="mt-6 rounded-2xl bg-surface px-6 py-10 text-ink-2">
          {when === "upcoming" ? "Yaklaşan etkinlik yok." : "Geçmiş etkinlik yok."}
        </p>
      )}
    </>
  );
}

const EMPTY: EventDraft = {
  title: "",
  description: "",
  date: "",
  start: "",
  endDate: "",
  end: "",
  locationType: "IN_PERSON",
  location: "",
  capacity: null,
  registrationRule: "OPEN",
  registrationDeadline: "",
  bring: "",
  program: [],
};
// Hatalı alana giderken sıra formdaki sırayla aynıdır: önce programdan önceki alanlar, sonra program satırları, sonra kalanlar.
const BEFORE_PROGRAM: (keyof EventDraft)[] = ["title", "description", "date", "start", "endDate", "end", "location"];
const AFTER_PROGRAM: (keyof EventDraft)[] = ["bring", "capacity", "registrationDeadline"];

/* Yalnızca formun alanları */
const draftOf = (e: PanelEvent): EventDraft => ({
  ...(Object.fromEntries((Object.keys(EMPTY) as (keyof EventDraft)[]).map((k) => [k, e[k]])) as EventDraft),
  endDate: e.endDate || e.date,
  program: e.program.map((s) => ({ ...s, key: newId() })),
});

// Açıklama, program ve "yanına al" üyelere özel etkinlikte de herkese döner (#28); gizli yer ya da bağlantı buradan sızmasın.
const PUBLIC_FIELD_HINT = "Etkinlik sayfasında herkes görür. Yeri ya da katılım bağlantısını buraya yazma.";

const stepName = (key: string, part: "time" | "text") => `program-${key}-${part}`;

function Missing() {
  const { base } = usePanel();
  return <PageHead title="Bu etkinliği bulamadık" back={{ href: `${base}/etkinlikler`, label: "Etkinliklere dön" }} />;
}

/* Etkinlik okunurken ve okunamayınca. Silinmiş, başka topluluğun ya da hatalı kimlik: 404. */
function EventPending({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { base } = usePanel();
  if (isApiError(error, "NOT_FOUND")) return <Missing />;
  return (
    <>
      <PageHead title="Etkinlik" back={{ href: `${base}/etkinlikler`, label: "Etkinliklere dön" }} />
      {error ? <LoadFailed error={error} onRetry={onRetry} /> : <Skeletons label="Etkinlik yükleniyor" />}
    </>
  );
}

const liveNow = (): Now => ({ date: dayOf(new Date()), time: timeOf(new Date()) });

/* Yeni etkinlik ve düzenleme. Başlamış ya da iptal edilmiş etkinlik değiştirilemez (EVENT_NOT_EDITABLE). */
export function LiveEventEditor({ id }: { id: string }) {
  return id === "yeni" ? <LiveNewEvent /> : <LiveEditEvent key={id} id={id} />;
}

function LiveNewEvent() {
  const slug = useSlug();
  const overview = useOverview();
  return (
    <EventForm
      now={liveNow}
      onSave={async (_, v, publish) => {
        await createEvent(slug, v, publish ? "PUBLISHED" : "DRAFT");
        void overview.reload().catch(() => {});
      }}
    />
  );
}

function LiveEditEvent({ id }: { id: string }) {
  const path = eventPath(useSlug(), id);
  const overview = useOverview();
  const { data: event, error, retry, reload, update } = useLoad(path, loadEvent, { keep: true });
  if (!event) return <EventPending error={error} onRetry={retry} />;

  const run = async (request: () => Promise<PanelEvent>) => {
    let fresh: PanelEvent;
    try {
      fresh = await request();
      update(() => fresh);
    } catch (e) {
      // Sayfa açıkken etkinlik başlamış, iptal edilmiş ya da yeni kayıt gelmiş: form güncel hâli göstersin.
      if (isApiError(e, "EVENT_NOT_EDITABLE") || isApiError(e, "CAPACITY_BELOW_REGISTRATIONS")) await reload().catch(() => {});
      throw e;
    }
    // Özet sayfasındaki yaklaşan etkinlikler
    void overview.reload().catch(() => {});
    return fresh;
  };
  return (
    <EventForm
      event={event}
      failed={error ? <LoadFailed error={error} onRetry={retry} /> : undefined}
      now={liveNow}
      onSave={async (before, v, publish) => {
        // Yayımlama ayrı istektir; arada hata olursa değişiklikler taslakta kalır.
        let fresh = event;
        if (Object.keys(eventChanges(before, v)).length) fresh = await run(() => saveEvent(path, before, v));
        if (publish) fresh = await run(() => publishEvent(path));
        return fresh;
      }}
      onCancel={async (reason) => void (await run(() => cancelEvent(path, reason)))}
    />
  );
}

/* Tasarım incelemesi: örnek veri */
export function EventEditor({ id }: { id: string }) {
  const { community, update } = useCommunity();
  const event = community.events.find((e) => e.id === id);
  if (!event && id !== "yeni") return <Missing />;
  return (
    <EventForm
      key={id}
      event={event && samplePanelEvent(event)}
      now={() => ({ date: TODAY, time: "00:00" })}
      onSave={async (_, v, publish) => {
        const saved: AdminEvent = {
          ...(event ?? { id: newId(), registrations: [] }),
          ...v,
          bring: v.bring.trim(),
          program: cleanProgram(v.program, v.start),
          status: publish ? "PUBLISHED" : (event?.status ?? "DRAFT"),
        };
        update((c) => ({ events: event ? c.events.map((e) => (e.id === id ? saved : e)) : [...c.events, saved] }));
        return samplePanelEvent(saved);
      }}
      onCancel={async (reason) =>
        update((c) => ({
          events: c.events.map((e) =>
            e.id === id ? { ...e, status: "CANCELLED", cancelReason: reason.trim() || undefined } : e,
          ),
        }))
      }
    />
  );
}

function EventForm({
  event,
  failed,
  now,
  onSave,
  onCancel,
}: {
  /** Kayıtlı hâli; yeni etkinlikte yok */
  event?: PanelEvent;
  /** Sayfaya dönünce bilgiler yenilenemediyse formun üstünde durur */
  failed?: ReactNode;
  now: () => Now;
  /** `before`: düzenlemenin başladığı hâl. Kaydedilmiş hâli döner (yeni etkinlikte boş); başarısızsa ApiError fırlatır. */
  onSave: (before: EventDraft, after: EventDraft, publish: boolean) => Promise<PanelEvent | void>;
  onCancel?: (reason: string) => Promise<void>;
}) {
  const { base } = usePanel();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const focused = useRef<Element>(null);
  const rejected = useRef<string[]>([]);
  const [shown, setShown] = useState(event);
  // Düzenlemenin başladığı hâl: yalnızca buna göre değişen alanlar gönderilir.
  const [start, setStart] = useState<EventDraft>(() => (event ? draftOf(event) : EMPTY));
  const [v, setV] = useState(start);
  const [errors, setErrors] = useState<ReturnType<typeof validateEvent>>({});
  const [stepErrors, setStepErrors] = useState<ReturnType<typeof validateProgram>>({});
  const [asking, setAsking] = useState<"publish" | "cancel" | null>(null);
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useNotice();

  const registered = event?.registered ?? 0;
  const live = event?.status === "PUBLISHED";
  const started = event?.phase === "ONGOING" || event?.phase === "PAST";
  const locked = event?.status === "CANCELLED" || (live && started);
  const dirty = !sameEvent(v, start);

  // Kaydedince ve sayfaya dönünce bilgiler yenilenir. Yarım kalan düzenlemenin üstüne yazılmaz;
  // artık değiştirilemeyen etkinlikte ise kaydedilmemiş yazılar değil, kayıtlı hâli görünür.
  const show = (e: PanelEvent) => {
    const saved = draftOf(e);
    setStart(saved);
    setV(saved);
    setErrors({});
    setStepErrors({});
  };
  if (event && event !== shown) {
    setShown(event);
    if (locked || !dirty || sameEvent(v, draftOf(event))) show(event);
    if (locked) setAsking(null);
  }

  // Yalnızca tarih, saat ya da yer değişince kayıtlılara bildirim gider (plan 7.7).
  const notifies =
    live &&
    registered > 0 &&
    (["date", "start", "endDate", "end", "location", "locationType"] as const).some((k) => v[k].trim() !== start[k]);

  const set = (patch: Partial<EventDraft>) => {
    setV((s) => ({ ...s, ...patch }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in patch))));
  };
  const bind = (
    k: "title" | "description" | "date" | "start" | "endDate" | "end" | "location" | "bring" | "registrationDeadline",
  ) => ({
    name: k,
    value: v[k],
    error: errors[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set({ [k]: e.target.value }),
  });

  /* Hata varsa ilk hatalı kutuya gider */
  const check = (publish: boolean) => {
    const next = validateEvent(v, registered, now(), publish);
    const nextSteps = validateProgram(v.program, v.start);
    setErrors(next);
    setStepErrors(nextSteps);
    const badSteps = v.program.flatMap((s) =>
      (["time", "text"] as const).filter((part) => nextSteps[s.key]?.[part]).map((part) => stepName(s.key, part)),
    );
    const bad = [...BEFORE_PROGRAM.filter((k) => next[k]), ...badSteps, ...AFTER_PROGRAM.filter((k) => next[k])];
    focusFirst(form.current, bad);
    return !bad.length;
  };

  /* Sunucunun kabul etmediği kutu: kilit açılınca odak oraya gider */
  const reject = (e: unknown) => {
    const next: Record<string, string> = {};
    if (isApiError(e, "CAPACITY_BELOW_REGISTRATIONS")) next.capacity = "Kayıtlı kişi sayısı bundan fazla.";
    if (isApiError(e, "VALIDATION_ERROR"))
      for (const d of e.details) next[eventFieldOf(d.field)] = "Bu alan kabul edilmedi. Kontrol et.";
    setErrors(next);
    rejected.current = Object.keys(next);
  };

  const changedMeanwhile = () => {
    setNotice("Etkinlik bu sırada başladı ya da iptal edildi. Yaptığın değişiklik kaydedilmedi.");
    window.scrollTo({ top: 0 });
  };

  const save = useAction(async (publish: boolean) => {
    setNotice("");
    let saved: PanelEvent | void;
    try {
      saved = await onSave(start, v, publish);
    } catch (e) {
      setAsking(null);
      if (isApiError(e, "EVENT_NOT_EDITABLE")) return changedMeanwhile();
      reject(e);
      throw e;
    }
    setAsking(null);
    if (!event) {
      // Next bu sayfayı gizli tutar; dönünce kaydedilmiş etkinlik formda durmasın.
      setV(EMPTY);
      return router.push(`${base}/etkinlikler`);
    }
    // Boş satırlar kaydedilmez, bu sırada başkasının değiştirdiği alan yanıtla gelir: form kaydedilen hâli gösterir.
    if (saved) show(saved);
    setNotice(
      publish
        ? "Etkinlik yayımlandı."
        : notifies
          ? `Kaydedildi, ${registered} kişiye bildirim gidecek.`
          : "Değişiklikler kaydedildi.",
    );
    window.scrollTo({ top: 0 });
  });

  const cancel = useAction(async () => {
    setNotice("");
    try {
      await onCancel?.(reason);
    } catch (e) {
      if (!isApiError(e, "EVENT_NOT_EDITABLE")) throw e;
      setAsking(null);
      return changedMeanwhile();
    }
    setAsking(null);
    setNotice("Etkinlik iptal edildi.");
    window.scrollTo({ top: 0 });
  });

  const busy = save.busy || cancel.busy;
  // Kayıt sürerken alanlar kilitlidir ve odak düşer; kilit açılınca kabul edilmeyen alana, yoksa kalınan yere dönülür.
  useEffect(() => {
    if (busy) return;
    if (rejected.current.length) focusFirst(form.current, rejected.current);
    else if (document.activeElement === document.body && focused.current instanceof HTMLElement)
      focused.current.focus({ preventScroll: true });
    rejected.current = [];
    focused.current = null;
  }, [busy]);

  const submit = (publish: boolean) => {
    if (busy || !check(publish)) return;
    focused.current = document.activeElement;
    void save.start(publish);
  };
  const ask = (what: "publish" | "cancel") => {
    save.clearError();
    cancel.clearError();
    setAsking(what);
  };
  /* Vazgeçince odak, soruyu açan düğmeye döner */
  const stopAsking = () => {
    const name = `ask-${asking}`;
    setAsking(null);
    requestAnimationFrame(() => focusFirst(form.current, [name]));
  };

  return (
    <>
      <PageHead
        title={event?.title ?? "Yeni etkinlik"}
        back={{ href: `${base}/etkinlikler`, label: "Etkinliklere dön" }}
      >
        {event && event.status !== "DRAFT" && (
          <Link href={`${base}/etkinlikler/${event.id}/kayitlar`} className={btn()}>
            {rollName(event)} ({registered})
          </Link>
        )}
      </PageHead>
      {notice}
      {failed && <div className="mb-6">{failed}</div>}
      {event && locked && (
        <p className="mb-6 max-w-prose wrap-anywhere text-ink-2">
          {event.status === "CANCELLED"
            ? `Bu etkinlik iptal edildi.${event.cancelReason ? ` Neden: ${event.cancelReason}` : ""}`
            : "Başlamış ya da bitmiş etkinlik değiştirilemez."}
        </p>
      )}

      <Split side={<EventSide event={event} v={v} />}>
        <Panel>
          <form
            ref={form}
            noValidate
            data-endpoint=""
            onSubmit={(e) => {
              e.preventDefault();
              // Yayımlama sorulurken Enter taslak kaydetmesin
              if (!locked && !asking) submit(false);
            }}
          >
            <fieldset disabled={locked || busy} className="min-w-0 space-y-6">
              <TextField label="Etkinliğin adı" maxLength={150} {...bind("title")} />
              <TextArea label="Açıklama" hint={PUBLIC_FIELD_HINT} maxLength={5000} {...bind("description")} />
              <div className="grid gap-x-4 gap-y-6 sm:grid-cols-[2fr_1fr]">
                <TextField
                  type="date"
                  label="Başlangıç tarihi"
                  {...bind("date")}
                  // Bitiş günü ayrıca seçilmediyse başlangıçla birlikte değişir
                  onChange={(e) => {
                    const date = e.target.value;
                    set({ date, ...(!v.endDate || v.endDate === v.date ? { endDate: date } : {}) });
                  }}
                />
                <TextField type="time" label="Başlangıç saati" {...bind("start")} />
                <TextField type="date" label="Bitiş tarihi" {...bind("endDate")} />
                <TextField type="time" label="Bitiş saati" {...bind("end")} />
              </div>
              <div className="space-y-3">
                <RadioField
                  name="locationType"
                  legend="Nerede"
                  value={v.locationType}
                  onChange={(locationType) => set({ locationType, location: "" })}
                  options={[
                    { value: "IN_PERSON", label: "Yüz yüze" },
                    { value: "ONLINE", label: "Çevrim içi" },
                  ]}
                />
                <TextField
                  label={v.locationType === "ONLINE" ? "Katılım bağlantısı" : "Yer"}
                  hint={v.locationType === "ONLINE" ? "https:// ile başlar. Yalnızca kayıtlı kişiler görür." : undefined}
                  // Backend'in sınırları: bağlantı 500, yer 300
                  maxLength={v.locationType === "ONLINE" ? 500 : 300}
                  type={v.locationType === "ONLINE" ? "url" : "text"}
                  {...bind("location")}
                />
              </div>
              <ProgramEditor
                steps={v.program}
                errors={stepErrors}
                start={v.start}
                disabled={locked}
                onChange={(program, changed) => {
                  set({ program });
                  // Hata gösteriliyorsa yeniden hesaplanır: bir saati düzeltmek sonraki adımın sıra hatasını da kaldırır.
                  if (changed) setStepErrors((e) => (Object.keys(e).length ? validateProgram(program, v.start) : e));
                }}
              />
              <TextField
                label="Yanına alman gerekenler"
                optional
                hint={PUBLIC_FIELD_HINT}
                maxLength={BRING_MAX_LENGTH}
                {...bind("bring")}
              />
              <RadioField
                name="registrationRule"
                legend="Kimler kaydolabilir"
                value={v.registrationRule}
                onChange={(registrationRule) => set({ registrationRule })}
                options={[
                  { value: "OPEN", label: "Herkes" },
                  { value: "MEMBERS_ONLY", label: "Yalnızca üyeler" },
                ]}
              />
              <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2">
                <TextField
                  name="capacity"
                  label="Kontenjan"
                  optional
                  hint="Boş bırakırsan sınır olmaz."
                  inputMode="numeric"
                  maxLength={5}
                  error={errors.capacity}
                  value={v.capacity ?? ""}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "");
                    set({ capacity: digits ? Number(digits) : null });
                  }}
                />
                <TextField
                  type="date"
                  label="Son kayıt günü"
                  optional
                  hint="Boşsa başlayana kadar açık kalır."
                  {...bind("registrationDeadline")}
                />
              </div>

              {!locked && !asking && (
                <div className="border-t border-line pt-6">
                  {notifies && (
                    <p className="mb-4 text-sm">
                      Tarih, saat ya da yer değişti. Kaydedince {registered} kayıtlıya bildirim gider.
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-3">
                    {live ? (
                      <>
                        <button type="submit" disabled={!dirty} aria-busy={save.busy} className={btn("main")}>
                          {save.busy ? "Kaydediliyor…" : "Kaydet"}
                        </button>
                        <button
                          type="button"
                          name="ask-cancel"
                          onClick={() => ask("cancel")}
                          className={cx(btn("quiet"), "ml-auto")}
                        >
                          Etkinliği iptal et
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          name="ask-publish"
                          onClick={() => check(true) && ask("publish")}
                          className={btn("main")}
                        >
                          Yayımla
                        </button>
                        {/* Enter tuşu taslak kaydeder; yayımlamak bilinçli bir tıklama ister */}
                        <button type="submit" disabled={!!event && !dirty} aria-busy={save.busy} className={btn()}>
                          {save.busy ? "Kaydediliyor…" : "Taslak olarak kaydet"}
                        </button>
                      </>
                    )}
                  </div>
                  <ActionError error={save.error} />
                </div>
              )}
            </fieldset>
          </form>

          {asking === "publish" && (
            <div className="mt-6 border-t border-line pt-6">
              <Confirm
                question="Etkinlik yayımlansın mı?"
                detail="Etkinlik sitede görünür ve kayıtlar açılır. Yayımlanan etkinlik yeniden taslak yapılamaz, yalnızca iptal edilebilir."
                yes="Yayımla"
                busy={save.busy}
                onNo={stopAsking}
                onYes={() => submit(true)}
              />
            </div>
          )}
          {asking === "cancel" && (
            <div className="mt-6 border-t border-line pt-6">
              <Confirm
                question="Etkinlik iptal edilsin mi?"
                detail={`Geri alınamaz. Etkinlik listede “İptal edildi” diye kalır${registered ? `, ${registered} kayıtlıya bildirim gider` : ""}.${dirty ? " Formdaki kaydedilmemiş değişiklikler silinir." : ""}`}
                yes="Etkinliği iptal et"
                busy={cancel.busy}
                onNo={stopAsking}
                onYes={cancel.start}
              >
                <div className="mt-3">
                  <TextField
                    name="reason"
                    label="Neden"
                    optional
                    hint="Etkinlik sayfasında herkes görür. Kişisel bilgi yazma."
                    autoFocus
                    maxLength={500}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </div>
                <ActionError error={cancel.error} />
              </Confirm>
            </div>
          )}
        </Panel>
      </Split>
    </>
  );
}

/*
  Program adımları (#28 kararı): saat + ne olacağı, en fazla 20 adım, saatler artan sırada.
  Satırlar eklenip silinir; silinince odak sonraki satıra, satır kalmadıysa "Adım ekle"ye gider.
*/
function ProgramEditor({
  steps,
  errors,
  start,
  disabled,
  onChange,
}: {
  steps: DraftStep[];
  errors: ReturnType<typeof validateProgram>;
  start: string;
  disabled: boolean;
  onChange: (steps: DraftStep[], changed?: string) => void;
}) {
  const box = useRef<HTMLFieldSetElement>(null);
  const hint = useId();
  const full = steps.length >= PROGRAM_MAX_STEPS;
  // Odak, satır eklenip silindikten sonraki ilk çizimde taşınır.
  const pendingFocus = useRef<string | null>(null);
  useEffect(() => {
    if (!pendingFocus.current) return;
    box.current?.querySelector<HTMLElement>(`[name="${pendingFocus.current}"]`)?.focus();
    pendingFocus.current = null;
  });
  const focus = (name: string) => {
    pendingFocus.current = name;
  };

  const add = () => {
    const key = newId();
    // İlk adım çoğunlukla etkinliğin başlangıcıdır; saati hazır gelir, metinden başlanır.
    const time = steps.length ? "" : start;
    onChange([...steps, { key, time, text: "" }]);
    focus(stepName(key, time ? "text" : "time"));
  };
  const edit = (key: string, patch: Partial<DraftStep>) =>
    onChange(
      steps.map((s) => (s.key === key ? { ...s, ...patch } : s)),
      key,
    );
  const remove = (i: number) => {
    const next = steps.filter((_, j) => j !== i);
    onChange(next, steps[i].key);
    const after = next[i] ?? next[i - 1];
    focus(after ? stepName(after.key, "time") : "program-add");
  };

  return (
    <fieldset ref={box} aria-describedby={hint}>
      <legend className="text-sm font-medium">
        Program <span className="font-normal text-muted">(isteğe bağlı)</span>
      </legend>
      <p id={hint} className="mt-1.5 text-sm text-muted">
        Saatler sırayla, en fazla {PROGRAM_MAX_STEPS} adım. {PUBLIC_FIELD_HINT}
      </p>

      {steps.length > 0 && (
        <>
          {/* Dar ekranda metin kutusu alt satıra iner; sütun başlığı yerine her kutunun etiketi görünür */}
          <div aria-hidden className="mt-4 grid grid-cols-[7rem_minmax(0,1fr)_3rem] gap-x-3 text-sm text-ink-2 max-sm:hidden">
            <span>Saat</span>
            <span>Ne olacak</span>
          </div>
          <ol className="mt-1.5 space-y-3">
            {steps.map((s, i) => (
              <li
                key={s.key}
                className="grid grid-cols-[7rem_minmax(0,1fr)_3rem] items-start gap-x-3 max-sm:gap-y-2 max-sm:border-b max-sm:border-line-2 max-sm:pb-3"
              >
                <TextField
                  type="time"
                  name={stepName(s.key, "time")}
                  label={`${i + 1}. adımın saati`}
                  hiddenLabel
                  value={s.time}
                  error={errors[s.key]?.time}
                  onChange={(e) => edit(s.key, { time: e.target.value })}
                />
                <TextField
                  name={stepName(s.key, "text")}
                  label={`${i + 1}. adımda ne olacak`}
                  hiddenLabel
                  wrap="max-sm:order-last max-sm:col-span-3"
                  maxLength={STEP_MAX_LENGTH}
                  value={s.text}
                  error={errors[s.key]?.text}
                  onChange={(e) => edit(s.key, { text: e.target.value })}
                />
                {!disabled && (
                  <button type="button" onClick={() => remove(i)} className={cx(btn("quiet"), "px-0 max-sm:col-start-3 max-sm:self-end")}>
                    Sil<span className="sr-only">: {i + 1}. adım</span>
                  </button>
                )}
              </li>
            ))}
          </ol>
        </>
      )}

      {!disabled && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" name="program-add" onClick={add} disabled={full} className={btn()}>
            <Icon name="plus" className="mr-1.5 size-4" />
            Adım ekle
          </button>
          {full && <p className="text-sm text-muted">{PROGRAM_MAX_STEPS} adımın hepsi kullanıldı.</p>}
        </div>
      )}
      {disabled && !steps.length && <p className="mt-2 text-ink-2">Program eklenmemiş.</p>}
    </fieldset>
  );
}

/* Formun yanı: yazılanın özeti ve kayıt durumu */
function EventSide({ event, v }: { event?: PanelEvent; v: EventDraft }) {
  const registered = event?.registered ?? 0;
  return (
    <>
      <Panel title="Özet">
        <p className="font-medium wrap-anywhere">{v.title || "Etkinliğin adı"}</p>
        <div className="mt-4">
          <Facts
            items={[
              ["Durum", event ? statusText(event) : "Yeni"],
              ["Tarih", v.date ? formatDate(v.date).long : "Seçilmedi"],
              ...(v.date && v.endDate > v.date ? [["Bitiş", formatDate(v.endDate).long] as [string, string]] : []),
              ["Saat", v.start && v.end ? `${v.start}-${v.end}` : "Yazılmadı"],
              ["Program", cleanProgram(v.program, v.start).length ? `${cleanProgram(v.program, v.start).length} adım` : "Yok"],
              ["Katılım", v.registrationRule === "OPEN" ? "Herkese açık" : "Üyelere özel"],
              ["Kontenjan", v.capacity ?? "Sınırsız"],
            ]}
          />
        </div>
      </Panel>
      {event && event.status !== "DRAFT" && (
        <Panel title="Kayıtlar">
          <div className="flex items-center gap-4">
            {event.capacity && <Ring part={registered} whole={event.capacity} />}
            <p>
              <strong className="block text-2xl leading-tight font-semibold tabular-nums">{registered}</strong>
              <span className="text-sm text-muted">
                {event.capacity ? `${event.capacity} kişilik yer` : "kayıtlı kişi"}
              </span>
            </p>
          </div>
        </Panel>
      )}
    </>
  );
}

/* Kayıt listesi ve yoklama (US-09): etkinlik günü ve sonrasında işaretlenir, düzeltilebilir */
export function LiveRegistrations({ id }: { id: string }) {
  const slug = useSlug();
  const path = eventPath(slug, id);
  const { data, error, retry, reload, update } = useLoad(path, loadRoll, { keep: true });
  const [notice, setNotice] = useNotice();
  if (!data) return <EventPending error={error} onRetry={retry} />;
  const { event, registrations } = data;
  return (
    <RegistrationsView
      key={id}
      event={event}
      all={registrations}
      notice={
        <>
          {notice}
          {error ? (
            <div className="mb-6">
              <LoadFailed error={error} onRetry={retry} />
            </div>
          ) : null}
        </>
      }
      onMark={async (r, attended) => {
        setNotice("");
        try {
          const { attended: saved } = await markAttendance(path, r.id, attended);
          update((d) => ({
            ...d,
            registrations: d.registrations.map((x) => (x.id === r.id ? { ...x, attended: saved } : x)),
          }));
        } catch (e) {
          // Sayfa açıkken etkinlik iptal edilmiş ya da günü değişmiş: düğmeler kalkar, nedeni yazar.
          if (isApiError(e, "ATTENDANCE_NOT_OPEN")) {
            const fresh = await reload();
            if (rollOpen(fresh.event)) throw e;
            setNotice(
              fresh.event.status === "CANCELLED"
                ? "Etkinlik bu sırada iptal edilmiş, yoklama alınmaz."
                : "Etkinliğin tarihi değişmiş. Yoklama etkinlik günü açılır.",
            );
            // Listenin altındayken düğmeler nedensiz kaybolmuş gibi görünmesin.
            window.scrollTo({ top: 0, behavior: "instant" });
            return;
          }
          // Sayfa açıkken kişi kaydını iptal etmiş.
          if (!isApiError(e, "REGISTRATION_NOT_ACTIVE") && !isApiError(e, "NOT_FOUND")) throw e;
          await reload();
          setNotice(`${r.fullName} bu sırada kaydını iptal etmiş. Listeyi güncelledik.`);
        }
      }}
      onDownload={async () => downloadRegistrations(slug, event, await loadRegistrations(path))}
    />
  );
}

/* Tasarım incelemesi: örnek veri */
export function Registrations({ id }: { id: string }) {
  const { community, update } = useCommunity();
  const event = community.events.find((e) => e.id === id);
  if (!event) return <Missing />;
  return (
    <RegistrationsView
      event={samplePanelEvent(event)}
      all={event.registrations}
      onMark={async (r, attended) =>
        update((c) => ({
          events: c.events.map((e) =>
            e.id === id
              ? { ...e, registrations: e.registrations.map((x) => (x.id === r.id ? { ...x, attended } : x)) }
              : e,
          ),
        }))
      }
      onDownload={async () => downloadRegistrations(community.slug, samplePanelEvent(event), event.registrations)}
    />
  );
}

function RegistrationsView({
  event,
  all,
  notice,
  onMark,
  onDownload,
}: {
  event: PanelEvent;
  all: EventRegistration[];
  notice?: ReactNode;
  onMark: (r: EventRegistration, attended: boolean | null) => Promise<void>;
  onDownload: () => Promise<void>;
}) {
  const { base } = usePanel();
  const [q, setQ] = useState("");
  const download = useAction(onDownload);

  const marking = rollOpen(event);
  const came = all.filter((r) => r.attended === true).length;
  const missed = all.filter((r) => r.attended === false).length;
  const list = all.filter((r) => matches(r.fullName, q)).sort((a, b) => a.fullName.localeCompare(b.fullName, "tr"));

  return (
    <>
      <PageHead title={event.title} back={{ href: `${base}/etkinlikler`, label: "Etkinliklere dön" }}>
        <Link href={`${base}/etkinlikler/${event.id}`} className={btn()}>
          Etkinlik bilgileri
        </Link>
      </PageHead>
      <p className="-mt-4 mb-6 text-ink-2">
        {formatDate(event.date).long} {event.start}, {placeText(event)}
      </p>
      {notice}
      <Split
        side={
          <>
            <Panel title={marking ? "Yoklama" : "Kayıtlar"}>
              {marking && (
                <div className="mb-4 flex items-center gap-4">
                  <Ring part={came} whole={all.length} />
                  <p className="text-sm text-ink-2">Kaydolanların gelme oranı</p>
                </div>
              )}
              <Facts
                items={
                  marking
                    ? [
                        ["Kayıtlı", all.length],
                        ["Geldi", came],
                        ["Gelmedi", missed],
                        ["İşaretlenmedi", all.length - came - missed],
                      ]
                    : [["Kayıtlı", `${all.length}${event.capacity ? ` / ${event.capacity}` : ""}`]]
                }
              />
              {!marking && (
                <p className="mt-4 text-sm text-ink-2">
                  {event.status === "CANCELLED"
                    ? "Etkinlik iptal edildi, yoklama alınmaz."
                    : "Yoklama etkinlik günü açılır."}
                </p>
              )}
              {all.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={download.start}
                    aria-disabled={download.busy}
                    aria-busy={download.busy}
                    className={cx(btn(), "mt-5 w-full")}
                  >
                    {download.busy ? "Hazırlanıyor…" : "Listeyi indir"}
                  </button>
                  <ActionError error={download.error} />
                </>
              )}
            </Panel>
            <p role="status" className="sr-only">
              {marking && `${came} geldi, ${missed} gelmedi`}
            </p>
          </>
        }
      >
        {all.length > 0 && (
          <div className="mb-4">
            <Search label="Ad ara" value={q} onChange={setQ} />
          </div>
        )}
        {!all.length ? (
          <Empty>Henüz kaydolan yok.</Empty>
        ) : !list.length ? (
          <Empty>“{q}” adında kayıtlı yok.</Empty>
        ) : (
          <ul className="divide-y divide-line-2 rounded-2xl bg-surface px-5 py-2 sm:px-6">
            {list.map((r) => (
              <RollRow key={r.id} r={r} marking={marking} onMark={onMark} />
            ))}
          </ul>
        )}
      </Split>
    </>
  );
}

function RollRow({
  r,
  marking,
  onMark,
}: {
  r: EventRegistration;
  marking: boolean;
  onMark: (r: EventRegistration, attended: boolean | null) => Promise<void>;
}) {
  // Basılan düğme yanıt beklenmeden işaretlenir; kaydedilemezse eski hâline döner.
  const [wanted, setWanted] = useState<boolean | null>(null);
  const { busy, error, start } = useAction((attended: boolean | null) => onMark(r, attended));
  const attended = busy ? wanted : r.attended;
  const mark = (next: boolean | null) => {
    if (busy) return;
    setWanted(next);
    void start(next);
  };
  return (
    <li className="py-1.5">
      <div className="flex min-h-11 items-center gap-3">
        <Avatar name={r.fullName} />
        <span className="min-w-0 flex-1 leading-snug font-medium wrap-anywhere">{r.fullName}</span>
        {marking && (
          <span role="group" aria-label={`${r.fullName} yoklaması`} aria-busy={busy} className="flex shrink-0 gap-1">
            {[
              { value: true, label: "Geldi" },
              { value: false, label: "Gelmedi" },
            ].map((o) => (
              <button
                key={o.label}
                type="button"
                aria-pressed={attended === o.value}
                // İkinci basış işareti kaldırır
                onClick={() => mark(attended === o.value ? null : o.value)}
                className={cx(
                  "h-10 rounded-lg border px-3.5 text-sm transition-colors pointer-coarse:h-11",
                  attended !== o.value && "border-transparent text-muted hover:bg-line-2 hover:text-ink",
                  // Gelen dolu, gelmeyen yalnızca çerçeveli: uzun listede bir bakışta ayrılır
                  attended === o.value &&
                    (o.value ? "border-berry bg-berry font-medium text-on-accent" : "border-berry font-medium"),
                )}
              >
                {o.label}
              </button>
            ))}
          </span>
        )}
      </div>
      <ActionError error={error} />
    </li>
  );
}
