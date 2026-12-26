import { api } from "./api";
import { isApiError } from "./api-errors";
import { clubInitials, shortNameOf } from "./communities";
import { addDays, dayOf, dayStart, timeOf } from "./format";
import { loadAll } from "./pages";
import type { Event, EventClub, EventPhase, ListedEvent, MyRegistration, Tint } from "./types";

/* Etkinlik ve kayıt uçları (plan 7.7, 7.8, 14.2). Yanıt türleri backend'deki DTO'larla aynıdır. */

/** Kayıt düğmesi neden kapalı. Sunucu hesaplar; tarayıcıda yeniden hesaplanmaz. */
export type BlockedReason =
  | "EVENT_CANCELLED"
  | "EVENT_PAST"
  | "REGISTRATION_CLOSED"
  | "LOGIN_REQUIRED"
  | "ALREADY_REGISTERED"
  | "EMAIL_NOT_VERIFIED"
  | "MEMBERS_ONLY"
  | "EVENT_FULL";

export type EventResponse = {
  slug: string;
  title: string;
  startsAt: string;
  endsAt: string;
  locationType: "IN_PERSON" | "ONLINE";
  locationText: string | null;
  registrationRule: "OPEN" | "MEMBERS_ONLY";
  status: "PUBLISHED" | "CANCELLED";
  remainingSpots: number | null;
  community: { name: string; slug: string; brandColor: Tint };
  description: string;
  bring: string | null;
  program: { time: string; text: string }[] | null;
  onlineUrl: string | null;
  registrationDeadline: string | null;
  cancelReason: string | null;
  viewer: { registrationStatus: "NONE" | "REGISTERED"; canRegister: boolean; blockedReason: BlockedReason | null };
};

/** Etkinlik sayfasının verisi */
export type EventPage = {
  event: Event;
  club: EventClub;
  /** null: kayıt olabilir */
  blocked: BlockedReason | null;
  /** Başlamış ama bitmemiş (EVENT_PAST başlangıca göredir) */
  ongoing: boolean;
};

const toEventClub = ({ name, slug, brandColor }: EventResponse["community"]): EventClub => ({
  name,
  slug,
  short: shortNameOf(name),
  initials: clubInitials(name),
  tint: brandColor,
});

/** Başlangıç ve bitişin Türkiye'deki günü ve saati */
function toWhen({ startsAt, endsAt }: Pick<EventResponse, "startsAt" | "endsAt">) {
  const date = dayOf(startsAt);
  const endDate = dayOf(endsAt);
  return { date, start: timeOf(startsAt), end: timeOf(endsAt), endDate: endDate === date ? undefined : endDate };
}

const isOngoing = (e: Pick<EventResponse, "startsAt" | "endsAt">, now: Date) =>
  new Date(e.startsAt) <= now && now < new Date(e.endsAt);

export function toEventPage(e: EventResponse, now = new Date()): EventPage {
  return {
    club: toEventClub(e.community),
    blocked: e.viewer.blockedReason,
    ongoing: isOngoing(e, now),
    event: {
      slug: e.slug,
      title: e.title,
      club: e.community.slug,
      ...toWhen(e),
      place: e.locationText ?? undefined,
      online: e.locationType === "ONLINE",
      onlineUrl: e.onlineUrl ?? undefined,
      left: e.remainingSpots ?? undefined,
      registrationDeadline: e.registrationDeadline ? dayOf(e.registrationDeadline) : undefined,
      registrationDeadlineTime: e.registrationDeadline ? timeOf(e.registrationDeadline) : undefined,
      membersOnly: e.registrationRule === "MEMBERS_ONLY",
      cancelled: e.status === "CANCELLED",
      cancelReason: e.cancelReason ?? undefined,
      description: e.description.split(/\n+/).map((p) => p.trim()).filter(Boolean),
      program: e.program ?? undefined,
      bring: e.bring ?? undefined,
      registration: e.viewer.registrationStatus === "REGISTERED" ? "registered" : "none",
    },
  };
}

/** Oturum, engelin kalktığını söylüyor: yanıt giriş ya da e-posta doğrulamasından önce alınmış */
export const isOutdated = (blocked: BlockedReason | null, user: { emailVerified: boolean } | null): boolean =>
  (blocked === "LOGIN_REQUIRED" && user !== null) || (blocked === "EMAIL_NOT_VERIFIED" && user?.emailVerified === true);

/** Kişiye bağlı nedenler; diğerleri etkinliğin kendi durumudur ve ziyaretçi için de geçerlidir */
const PERSONAL: (BlockedReason | null)[] = [null, "ALREADY_REGISTERED", "EMAIL_NOT_VERIFIED", "MEMBERS_ONLY", "EVENT_FULL"];

/** Sayfa açıkken çıkış yapıldıysa: önceki kişinin kaydı, bağlantısı ve üyelere özel yer ekranda kalmaz */
export function asVisitor({ event, blocked, ...page }: EventPage): EventPage {
  return {
    ...page,
    blocked: PERSONAL.includes(blocked) ? "LOGIN_REQUIRED" : blocked,
    event: {
      ...event,
      registration: "none",
      onlineUrl: undefined,
      place: event.membersOnly ? undefined : event.place,
    },
  };
}

const path = (slug: string) => `/events/${encodeURIComponent(slug)}`;

export const loadEvent = async (slug: string, signal?: AbortSignal) =>
  toEventPage(await api<EventResponse>(path(slug), { signal }));

/** Yanıt sayfanın güncel hâlidir: kalan yer, kayıt durumu ve artık görünen yer ile bağlantı */
export const registerToEvent = async (slug: string) =>
  toEventPage(await api<EventResponse>(`${path(slug)}/registrations`, { method: "POST" }));

/**
  Kaydı iptal eder ve `reload` ile ekrandakini yeniler. Sayfa açıkken etkinlik başlamış ya da iptal edilmişse
  kayıt yerinde kalır: ekran güncellenir ve "unchanged" döner. Diğer hatalar fırlatılır.
*/
export async function cancelRegistration(slug: string, reload: () => Promise<unknown>, fallback: () => void) {
  try {
    await api(`${path(slug)}/registrations/mine`, { method: "DELETE" });
  } catch (e) {
    if (isApiError(e) && e.status === 409) {
      // Güncel hâl okunamazsa nedenini hata metni söyler.
      await reload().catch(() => {
        throw e;
      });
      return "unchanged";
    }
    // Başka sekmede iptal edilmişse istenen sonuç zaten bu.
    if (!isApiError(e, "NOT_FOUND")) throw e;
  }
  // Yeniden okunamazsa en azından eski kayıt ekranda kalmasın.
  await reload().catch(fallback);
  return "cancelled";
}

/** Takvim dosyası; tarayıcı doğrudan indirir */
export const calendarUrl = (slug: string) => `/api/v1${path(slug)}/calendar.ics`;

/** Listelerin ortak öğesi (plan 7.7) */
export type EventListItemResponse = Pick<
  EventResponse,
  | "slug"
  | "title"
  | "startsAt"
  | "endsAt"
  | "locationType"
  | "locationText"
  | "registrationRule"
  | "status"
  | "remainingSpots"
  | "community"
> & { viewer: { registrationStatus: "NONE" | "REGISTERED" } | null };

/* Son kayıt tarihi liste yanıtında yoktur: "Kayıt kapandı" yalnızca etkinlik sayfasında görünür. */
function phaseOf(e: EventListItemResponse, now: Date): EventPhase {
  if (e.status === "CANCELLED") return "cancelled";
  if (isOngoing(e, now)) return "ongoing";
  return new Date(e.startsAt) <= now ? "past" : "open";
}

export const toListedEvent = (e: EventListItemResponse, now = new Date()): ListedEvent => ({
  slug: e.slug,
  title: e.title,
  club: toEventClub(e.community),
  ...toWhen(e),
  place: e.locationText ?? undefined,
  online: e.locationType === "ONLINE",
  left: e.remainingSpots ?? undefined,
  membersOnly: e.registrationRule === "MEMBERS_ONLY",
  registration: e.viewer?.registrationStatus === "REGISTERED" ? "registered" : "none",
  phase: phaseOf(e, now),
});

/** Ziyaretçinin gördüğü: kendi kaydı ve üyelere özel yer yok */
export const forVisitor = (e: ListedEvent): ListedEvent => ({
  ...e,
  registration: "none",
  place: e.membersOnly ? undefined : e.place,
});

const loadEvents = async (path: string, signal?: AbortSignal) =>
  (await loadAll<EventListItemResponse>(path, (e) => e.slug, signal)).map((e) => toListedEvent(e));

/** `monday`: haftanın ilk günü. Haftanın sınırı Türkiye saatine göredir. */
export const loadWeekEvents = (monday: string, signal?: AbortSignal) =>
  loadEvents(`/events?from=${dayStart(monday)}&to=${dayStart(addDays(monday, 7))}`, signal);

export const loadUpcomingEvents = (_key: string, signal?: AbortSignal) => loadEvents("/events", signal);

export type EventLists = { upcoming: ListedEvent[]; past: ListedEvent[] };

/** Topluluğun etkinlikleri. Sunucu başlangıca göre ayırır; süren etkinlik burada yaklaşanların başına alınır. */
export async function loadClubEvents(slug: string, signal?: AbortSignal): Promise<EventLists> {
  const list = (when: "upcoming" | "past") => loadEvents(`/communities/${encodeURIComponent(slug)}/events?when=${when}`, signal);
  const [upcoming, started] = await Promise.all([list("upcoming"), list("past")]);
  return {
    upcoming: [...started.filter((e) => e.phase === "ongoing").reverse(), ...upcoming],
    past: started.filter((e) => e.phase !== "ongoing"),
  };
}

/** GET /me/registrations öğesi */
export type MyRegistrationResponse = Pick<
  EventResponse,
  "slug" | "title" | "startsAt" | "endsAt" | "locationType" | "locationText" | "registrationDeadline" | "status"
> & { community: EventResponse["community"] & { isActive: boolean } };

export function toMyRegistration(r: MyRegistrationResponse, now = new Date()): MyRegistration {
  return {
    slug: r.slug,
    title: r.title,
    ...toWhen(r),
    place: r.locationText ?? undefined,
    online: r.locationType === "ONLINE",
    cancelled: r.status === "CANCELLED",
    club: toEventClub(r.community),
    inactive: !r.community.isActive,
    started: new Date(r.startsAt) <= now,
    closed: r.registrationDeadline !== null && new Date(r.registrationDeadline) < now,
  };
}

const loadRegistrations = async (when: "upcoming" | "past", signal?: AbortSignal) =>
  (await loadAll<MyRegistrationResponse>(`/me/registrations?when=${when}`, (r) => r.slug, signal)).map((r) => toMyRegistration(r));

/** Sıradaki kayıt: başlamamış, iptal edilmemiş, sayfası açık ilk etkinlik */
export const loadNextRegistration = async (_key: string, signal?: AbortSignal): Promise<MyRegistration | null> =>
  (await loadRegistrations("upcoming", signal)).find((r) => !r.started && !r.cancelled && !r.inactive) ?? null;

export type MyRegistrations = { upcoming: MyRegistration[]; past: MyRegistration[] };

/** Kişinin bütün etkin kayıtları. Ayrımı sunucu bitişe göre yapar: süren etkinlik yaklaşanlarda kalır. */
export async function loadMyRegistrations(_key: string, signal?: AbortSignal): Promise<MyRegistrations> {
  const [upcoming, past] = await Promise.all([loadRegistrations("upcoming", signal), loadRegistrations("past", signal)]);
  return { upcoming, past };
}
