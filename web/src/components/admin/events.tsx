"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { AdminEvent } from "@/lib/admin-types";
import { shortDate, validateEvent, type EventDraft } from "@/lib/admin";
import { formatDate } from "@/lib/format";
import { TODAY } from "@/mocks/today";
import { cx } from "../ui";
import { newId, useCommunity } from "./store";
import { downloadRegistrations } from "./documents";
import {
  Avatar,
  Confirm,
  Empty,
  Facts,
  Filter,
  PageHead,
  Panel,
  RadioField,
  Ring,
  Search,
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

export const registeredText = (e: AdminEvent) =>
  e.status === "DRAFT" ? "Yayında değil" : `${e.registrations.length}${e.capacity ? ` / ${e.capacity}` : ""}`;

const isPast = (e: AdminEvent) => e.date < TODAY;

function statusText(e: AdminEvent) {
  if (e.status === "CANCELLED") return "İptal edildi";
  if (e.status === "DRAFT") return "Taslak";
  return isPast(e) ? "Bitti" : e.date === TODAY ? "Bugün" : "Yayında";
}

export function EventList() {
  const { community, base } = useCommunity();
  const [when, setWhen] = useState<"upcoming" | "past">("upcoming");
  const upcoming = community.events.filter((e) => !isPast(e)).sort((a, b) => a.date.localeCompare(b.date));
  const past = community.events.filter(isPast).sort((a, b) => b.date.localeCompare(a.date));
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
          { value: "upcoming", label: "Yaklaşan", count: upcoming.length },
          { value: "past", label: "Geçmiş", count: past.length },
        ]}
      />
      {list.length ? (
        <div className="mt-6">
          <Table label="Etkinlikler" head={["Etkinlik", "Tarih", "Durum", "Kayıtlı", ""]}>
            {list.map((e) => (
              <tr key={e.id}>
                <td className={cx(td, "min-w-52")}>
                  <Link href={`${base}/etkinlikler/${e.id}`} className={rowLink}>
                    {e.title}
                  </Link>
                  <span className="mt-0.5 block text-sm text-muted">{e.location}</span>
                </td>
                <td className={cx(td, "whitespace-nowrap tabular-nums")}>
                  {shortDate(e.date)} {e.start}
                </td>
                <td className={cx(td, "whitespace-nowrap")}>{statusText(e)}</td>
                <td className={cx(td, "whitespace-nowrap tabular-nums")}>{registeredText(e)}</td>
                <td className={cx(td, "whitespace-nowrap")}>
                  {e.status === "PUBLISHED" && (
                    <Link href={`${base}/etkinlikler/${e.id}/kayitlar`} className={rowLink}>
                      {e.date <= TODAY ? "Yoklama" : "Kayıtlar"}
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
  end: "",
  locationType: "IN_PERSON",
  location: "",
  capacity: null,
  registrationRule: "OPEN",
  registrationDeadline: "",
};
const ORDER: (keyof EventDraft)[] = [
  "title",
  "description",
  "date",
  "start",
  "end",
  "location",
  "capacity",
  "registrationDeadline",
];

/* Yalnızca formun alanları: yoklama ya da durum formdaki eski kopyayla ezilmesin */
const draftOf = (e: AdminEvent) =>
  Object.fromEntries((Object.keys(EMPTY) as (keyof EventDraft)[]).map((k) => [k, e[k]])) as EventDraft;

function useEvent(id: string) {
  return useCommunity().community.events.find((e) => e.id === id);
}

function Missing() {
  const { base } = useCommunity();
  return <PageHead title="Bu etkinliği bulamadık" back={{ href: `${base}/etkinlikler`, label: "Etkinliklere dön" }} />;
}

/* Yeni etkinlik ve düzenleme. Başlamış ya da iptal edilmiş etkinlik değiştirilemez (EVENT_NOT_EDITABLE). */
export function EventEditor({ id }: { id: string }) {
  const event = useEvent(id);
  if (!event && id !== "yeni") return <Missing />;
  return <EventForm key={id} event={event} />;
}

function EventForm({ event }: { event?: AdminEvent }) {
  const { base, update } = useCommunity();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [v, setV] = useState<EventDraft>(event ? draftOf(event) : EMPTY);
  const [errors, setErrors] = useState<ReturnType<typeof validateEvent>>({});
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useNotice();

  const registered = event?.registrations.length ?? 0;
  const live = event?.status === "PUBLISHED";
  const locked = !!event && (event.status === "CANCELLED" || event.date < TODAY);
  // Yalnızca tarih, saat ya da yer değişince kayıtlılara bildirim gider (plan 7.7).
  const notifies =
    live &&
    registered > 0 &&
    (["date", "start", "end", "location", "locationType"] as const).some((k) => v[k] !== event[k]);

  const set = (patch: Partial<EventDraft>) => {
    setV((s) => ({ ...s, ...patch }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in patch))));
  };
  const bind = (k: "title" | "description" | "date" | "start" | "end" | "location" | "registrationDeadline") => ({
    name: k,
    value: v[k],
    error: errors[k],
    disabled: locked,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set({ [k]: e.target.value }),
  });

  const save = (status: AdminEvent["status"]) => {
    const next = validateEvent(v, registered, TODAY);
    setErrors(next);
    const bad = ORDER.filter((k) => next[k]);
    if (bad.length) return focusFirst(form.current, bad);
    if (event) {
      update((c) => ({ events: c.events.map((e) => (e.id === event.id ? { ...e, ...v, status } : e)) }));
      setNotice(
        status !== event.status
          ? "Etkinlik yayımlandı."
          : notifies
            ? `Kaydedildi, ${registered} kişiye bildirim gidecek.`
            : "Değişiklikler kaydedildi.",
      );
      window.scrollTo({ top: 0 });
    } else {
      update((c) => ({ events: [...c.events, { ...v, id: newId(), status, registrations: [] }] }));
      router.push(`${base}/etkinlikler`);
    }
  };

  const cancel = () => {
    update((c) => ({
      events: c.events.map((e) =>
        e.id === event?.id ? { ...e, status: "CANCELLED", cancelReason: reason.trim() || undefined } : e,
      ),
    }));
    setCancelling(false);
    setNotice("Etkinlik iptal edildi.");
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      <PageHead
        title={event?.title ?? "Yeni etkinlik"}
        back={{ href: `${base}/etkinlikler`, label: "Etkinliklere dön" }}
      >
        {event && event.status !== "DRAFT" && (
          <Link href={`${base}/etkinlikler/${event.id}/kayitlar`} className={btn()}>
            {live && event.date <= TODAY ? "Yoklama" : "Kayıtlar"} ({registered})
          </Link>
        )}
      </PageHead>
      {notice}
      {locked && (
        <p className="mb-6 max-w-prose text-ink-2">
          {event.status === "CANCELLED"
            ? `Bu etkinlik iptal edildi.${event.cancelReason ? ` Neden: ${event.cancelReason}` : ""}`
            : "Geçmiş etkinlik değiştirilemez."}
        </p>
      )}

      <Split side={<EventSide event={event} v={v} />}>
        <Panel>
          <form
            ref={form}
            noValidate
            data-endpoint=""
            className="space-y-6"
            onSubmit={(e) => {
              e.preventDefault();
              if (!locked) save(live ? "PUBLISHED" : "DRAFT");
            }}
          >
            <TextField label="Etkinliğin adı" maxLength={120} {...bind("title")} />
            <TextArea label="Açıklama" maxLength={4000} {...bind("description")} />
            <div className="grid gap-x-4 gap-y-6 sm:grid-cols-[2fr_1fr_1fr]">
              <TextField type="date" label="Tarih" {...bind("date")} />
              <TextField type="time" label="Başlangıç" {...bind("start")} />
              <TextField type="time" label="Bitiş" {...bind("end")} />
            </div>
            <div className="space-y-3">
              <RadioField
                name="locationType"
                legend="Nerede"
                disabled={locked}
                value={v.locationType}
                onChange={(locationType) => set({ locationType, location: "" })}
                options={[
                  { value: "IN_PERSON", label: "Yüz yüze" },
                  { value: "ONLINE", label: "Çevrim içi" },
                ]}
              />
              <TextField
                label={v.locationType === "ONLINE" ? "Katılım bağlantısı" : "Yer"}
                hint={v.locationType === "ONLINE" ? "Yalnızca kayıtlı kişiler görür." : undefined}
                maxLength={300}
                {...bind("location")}
              />
            </div>
            <RadioField
              name="registrationRule"
              legend="Kimler kaydolabilir"
              disabled={locked}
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
                disabled={locked}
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

            {!locked && !cancelling && (
              <div className="border-t border-line pt-6">
                {notifies && (
                  <p className="mb-4 text-sm">
                    Tarih, saat ya da yer değişti. Kaydedince {registered} kayıtlıya bildirim gider.
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  {live ? (
                    <>
                      <button type="submit" className={btn("main")}>
                        Kaydet
                      </button>
                      <button type="button" onClick={() => setCancelling(true)} className={cx(btn("quiet"), "ml-auto")}>
                        Etkinliği iptal et
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="button" onClick={() => save("PUBLISHED")} className={btn("main")}>
                        Yayımla
                      </button>
                      {/* Enter tuşu taslak kaydeder; yayımlamak bilinçli bir tıklama ister */}
                      <button type="submit" className={btn()}>
                        Taslak olarak kaydet
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </form>

          {cancelling && (
            <div className="mt-6 border-t border-line pt-6">
              <Confirm
                question="Etkinlik iptal edilsin mi?"
                detail={`Geri alınamaz. Etkinlik listede “İptal edildi” diye kalır${registered ? `, ${registered} kayıtlıya bildirim gider` : ""}.`}
                yes="Etkinliği iptal et"
                onNo={() => setCancelling(false)}
                onYes={cancel}
              >
                <div className="mt-3">
                  <TextField
                    name="reason"
                    label="Neden"
                    optional
                    hint="Etkinlik sayfasında herkes görür. Kişisel bilgi yazma."
                    autoFocus
                    maxLength={300}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </div>
              </Confirm>
            </div>
          )}
        </Panel>
      </Split>
    </>
  );
}

/* Formun yanı: yazılanın özeti ve kayıt durumu */
function EventSide({ event, v }: { event?: AdminEvent; v: EventDraft }) {
  const registered = event?.registrations.length ?? 0;
  return (
    <>
      <Panel title="Özet">
        <p className="font-medium wrap-anywhere">{v.title || "Etkinliğin adı"}</p>
        <div className="mt-4">
          <Facts
            items={[
              ["Durum", event ? statusText(event) : "Yeni"],
              ["Tarih", v.date ? formatDate(v.date).long : "Seçilmedi"],
              ["Saat", v.start && v.end ? `${v.start}-${v.end}` : "Yazılmadı"],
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
export function Registrations({ id }: { id: string }) {
  const event = useEvent(id);
  const { community, base, update } = useCommunity();
  const [q, setQ] = useState("");
  if (!event) return <Missing />;

  const all = event.registrations;
  const marking = event.status === "PUBLISHED" && event.date <= TODAY;
  const came = all.filter((r) => r.attended === true).length;
  const missed = all.filter((r) => r.attended === false).length;
  const list = all.filter((r) => matches(r.fullName, q)).sort((a, b) => a.fullName.localeCompare(b.fullName, "tr"));

  const mark = (id: string, attended: boolean | null) =>
    update((c) => ({
      events: c.events.map((e) =>
        e.id === event.id
          ? { ...e, registrations: e.registrations.map((r) => (r.id === id ? { ...r, attended } : r)) }
          : e,
      ),
    }));

  return (
    <>
      <PageHead title={event.title} back={{ href: `${base}/etkinlikler`, label: "Etkinliklere dön" }}>
        <Link href={`${base}/etkinlikler/${event.id}`} className={btn()}>
          Etkinlik bilgileri
        </Link>
      </PageHead>
      <p className="-mt-4 mb-6 text-ink-2">
        {formatDate(event.date).long} {event.start}, {event.location}
      </p>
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
                    : [["Kayıtlı", registeredText(event)]]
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
                <button
                  type="button"
                  onClick={() => downloadRegistrations(community.slug, event)}
                  className={cx(btn(), "mt-5 w-full")}
                >
                  Listeyi indir
                </button>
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
              <li key={r.id} className="flex min-h-14 items-center gap-3 py-1.5">
                <Avatar name={r.fullName} />
                <span className="min-w-0 flex-1 truncate font-medium">{r.fullName}</span>
                {marking && (
                  <span role="group" aria-label={`${r.fullName} yoklaması`} className="flex shrink-0 gap-1">
                    {[
                      { value: true, label: "Geldi" },
                      { value: false, label: "Gelmedi" },
                    ].map((o) => (
                      <button
                        key={o.label}
                        type="button"
                        aria-pressed={r.attended === o.value}
                        // İkinci basış işareti kaldırır
                        onClick={() => mark(r.id, r.attended === o.value ? null : o.value)}
                        className={cx(
                          "h-10 rounded-lg border px-3.5 text-sm transition-colors pointer-coarse:h-11",
                          r.attended !== o.value && "border-transparent text-muted hover:bg-line-2 hover:text-ink",
                          // Gelen dolu, gelmeyen yalnızca çerçeveli: uzun listede bir bakışta ayrılır
                          r.attended === o.value &&
                            (o.value ? "border-berry bg-berry font-medium text-on-accent" : "border-berry font-medium"),
                        )}
                      >
                        {o.label}
                      </button>
                    ))}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Split>
    </>
  );
}
