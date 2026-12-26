import { cleanProgram, type EventDraft } from "./admin";
import type { AdminEvent, EventPhase, EventRegistration, PanelEvent, ProgramStep } from "./admin-types";
import { api } from "./api";
import { dayOf, timeOf } from "./format";
import { managePath } from "./manage";
import { loadAll } from "./pages";

/* Panelin etkinlik, kayıt ve yoklama uçları (plan 7.7, 7.8) */

export type ManagedEventResponse = {
  id: string;
  title: string;
  description: string;
  bring: string | null;
  program: ProgramStep[] | null;
  startsAt: string;
  endsAt: string;
  locationType: "IN_PERSON" | "ONLINE";
  locationText: string | null;
  onlineUrl: string | null;
  capacity: number | null;
  registeredCount: number;
  registrationRule: "OPEN" | "MEMBERS_ONLY";
  registrationDeadline: string | null;
  status: AdminEvent["status"];
  cancelReason: string | null;
};

function phaseOf(startsAt: string, endsAt: string, now: Date): EventPhase {
  if (new Date(endsAt) <= now) return "PAST";
  if (new Date(startsAt) <= now) return "ONGOING";
  return dayOf(startsAt) === dayOf(now) ? "TODAY" : "UPCOMING";
}

export const toPanelEvent = (e: ManagedEventResponse, now = new Date()): PanelEvent => ({
  id: e.id,
  title: e.title,
  description: e.description,
  date: dayOf(e.startsAt),
  start: timeOf(e.startsAt),
  endDate: dayOf(e.endsAt),
  end: timeOf(e.endsAt),
  locationType: e.locationType,
  location: (e.locationType === "ONLINE" ? e.onlineUrl : e.locationText) ?? "",
  capacity: e.capacity,
  registrationRule: e.registrationRule,
  registrationDeadline: e.registrationDeadline ? dayOf(e.registrationDeadline) : "",
  bring: e.bring ?? "",
  program: e.program ?? [],
  status: e.status,
  cancelReason: e.cancelReason ?? undefined,
  registered: e.registeredCount,
  phase: phaseOf(e.startsAt, e.endsAt, now),
});

/* Formdaki gün ve saat Türkiye saatidir; Türkiye yıl boyunca UTC+3 kullanır. */
const at = (day: string, time: string) => new Date(`${day}T${time}+03:00`).toISOString();

/** Formun backend'e giden hâli. Form önce validateEvent'ten geçmiş olmalı. */
export function eventBody(v: EventDraft) {
  const online = v.locationType === "ONLINE";
  const place = v.location.trim();
  const program = cleanProgram(v.program, v.start);
  const startsAt = at(v.date, v.start);
  return {
    title: v.title.trim(),
    description: v.description.trim(),
    startsAt,
    endsAt: at(v.endDate || v.date, v.end),
    locationType: v.locationType,
    locationText: online ? null : place,
    onlineUrl: online ? place : null,
    program: program.length ? program : null,
    bring: v.bring.trim() || null,
    registrationRule: v.registrationRule,
    capacity: v.capacity,
    // Son kayıt günü gün sonuna kadar açıktır; etkinlik günüyse etkinlik başlayana kadar.
    registrationDeadline: !v.registrationDeadline
      ? null
      : v.registrationDeadline === v.date
        ? startsAt
        : at(v.registrationDeadline, "23:59:59"),
  };
}

/** Yalnızca değişen alanlar: aynı anda başka yöneticinin değiştirdiği alanın üstüne yazılmaz. */
export function eventChanges(before: EventDraft, after: EventDraft): Partial<ReturnType<typeof eventBody>> {
  const old = eventBody(before);
  return Object.fromEntries(
    Object.entries(eventBody(after)).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(old[k as keyof typeof old])),
  );
}

const FIELDS: Record<string, string> = { startsAt: "date", endsAt: "end", locationText: "location", onlineUrl: "location" };

/** Doğrulama hatasındaki alanı formdaki kutunun adına çevirir; program satırında "program" döner */
export const eventFieldOf = (field: string): string => FIELDS[field] ?? field.split(".")[0];

const eventsPath = (slug: string) => `${managePath(slug)}/events`;
/** Tek etkinliğin adresi; useLoad'un anahtarıdır */
export const eventPath = (slug: string, id: string) => `${eventsPath(slug)}/${encodeURIComponent(id)}`;

/** Taslaklar dahil bütün etkinlikler */
export const loadEvents = async (slug: string, signal?: AbortSignal) =>
  (await loadAll<ManagedEventResponse>(eventsPath(slug), (e) => e.id, signal)).map((e) => toPanelEvent(e));

export const loadEvent = async (path: string, signal?: AbortSignal) =>
  toPanelEvent(await api<ManagedEventResponse>(path, { signal }));

export const createEvent = async (slug: string, v: EventDraft, status: "DRAFT" | "PUBLISHED") =>
  toPanelEvent(await api<ManagedEventResponse>(eventsPath(slug), { method: "POST", body: { ...eventBody(v), status } }));

export const saveEvent = async (path: string, before: EventDraft, after: EventDraft) =>
  toPanelEvent(await api<ManagedEventResponse>(path, { method: "PATCH", body: eventChanges(before, after) }));

export const publishEvent = async (path: string) =>
  toPanelEvent(await api<ManagedEventResponse>(`${path}/publish`, { method: "POST" }));

export const cancelEvent = async (path: string, reason: string) =>
  toPanelEvent(
    await api<ManagedEventResponse>(`${path}/cancel`, { method: "POST", body: reason.trim() ? { reason: reason.trim() } : {} }),
  );

/** Kayıtlı herkes; iptal edilen kayıtlar gelmez */
export const loadRegistrations = (path: string, signal?: AbortSignal) =>
  loadAll<EventRegistration>(`${path}/registrations`, (r) => r.id, signal);

export type Roll = { event: PanelEvent; registrations: EventRegistration[] };

export async function loadRoll(path: string, signal?: AbortSignal): Promise<Roll> {
  const [event, registrations] = await Promise.all([loadEvent(path, signal), loadRegistrations(path, signal)]);
  return { event, registrations };
}

/** `null` işareti kaldırır */
export const markAttendance = (path: string, id: string, attended: boolean | null) =>
  api<EventRegistration>(`${path}/registrations/${id}/attendance`, { method: "PATCH", body: { attended } });
