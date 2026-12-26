import { afterEach, describe, expect, it, vi } from "vitest";
import { sameEvent, validateEvent, type EventDraft } from "./admin";
import {
  cancelEvent,
  createEvent,
  eventBody,
  eventChanges,
  eventFieldOf,
  eventPath,
  loadEvents,
  loadRoll,
  markAttendance,
  saveEvent,
  toPanelEvent,
  type ManagedEventResponse,
} from "./manage-events";

const response: ManagedEventResponse = {
  id: "e1",
  title: "Film gecesi",
  description: "Kısa film izliyoruz.",
  bring: null,
  program: null,
  startsAt: "2026-12-29T19:00:00.000Z",
  endsAt: "2026-12-29T22:30:00.000Z",
  locationType: "IN_PERSON",
  locationText: "B-204",
  onlineUrl: null,
  capacity: 30,
  registeredCount: 4,
  registrationRule: "OPEN",
  registrationDeadline: null,
  status: "PUBLISHED",
  cancelReason: null,
};

const draft: EventDraft = {
  title: "Film gecesi",
  description: "Kısa film izliyoruz.",
  date: "2026-12-29",
  start: "22:00",
  endDate: "2026-12-30",
  end: "01:30",
  locationType: "IN_PERSON",
  location: "B-204",
  capacity: 30,
  registrationRule: "OPEN",
  registrationDeadline: "",
  bring: "",
  program: [],
};

const stub = (reply: (url: string) => unknown) => {
  const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url) =>
    new Response(JSON.stringify(reply(url))),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
};
const sent = (fetch: ReturnType<typeof stub>, i = 0) => JSON.parse(String(fetch.mock.calls[i][1]?.body));
afterEach(() => vi.unstubAllGlobals());

describe("toPanelEvent", () => {
  it("anları Türkiye gününe ve saatine çevirir; gece yarısını geçen etkinliğin bitiş günü farklıdır", () => {
    expect(toPanelEvent(response, new Date("2026-12-26T09:00:00Z"))).toMatchObject({
      date: "2026-12-29",
      start: "22:00",
      endDate: "2026-12-30",
      end: "01:30",
      location: "B-204",
      registered: 4,
      phase: "UPCOMING",
      bring: "",
      program: [],
      registrationDeadline: "",
    });
  });

  it("çevrim içi etkinliğin yeri bağlantıdır", () => {
    const e = toPanelEvent({ ...response, locationType: "ONLINE", locationText: null, onlineUrl: "https://ornek.com/a" });
    expect(e.location).toBe("https://ornek.com/a");
  });

  it.each([
    ["2026-12-28T20:59:00Z", "UPCOMING"], // Türkiye'de 28 Aralık 23:59
    ["2026-12-28T21:00:00Z", "TODAY"], // Türkiye'de 29 Aralık 00:00: yoklama açılır
    ["2026-12-29T19:00:00Z", "ONGOING"],
    ["2026-12-29T22:30:00Z", "PAST"],
  ])("%s anında %s", (now, phase) => {
    expect(toPanelEvent(response, new Date(now)).phase).toBe(phase);
  });
});

describe("eventBody", () => {
  it("Türkiye saatini ana çevirir, boş alanları null gönderir", () => {
    expect(eventBody({ ...draft, title: " Film gecesi " })).toEqual({
      title: "Film gecesi",
      description: "Kısa film izliyoruz.",
      startsAt: "2026-12-29T19:00:00.000Z",
      endsAt: "2026-12-29T22:30:00.000Z",
      locationType: "IN_PERSON",
      locationText: "B-204",
      onlineUrl: null,
      program: null,
      bring: null,
      registrationRule: "OPEN",
      capacity: 30,
      registrationDeadline: null,
    });
  });

  it("son kayıt günü gün sonuna kadar, etkinlik günüyse başlangıca kadar açıktır", () => {
    expect(eventBody({ ...draft, registrationDeadline: "2026-12-28" }).registrationDeadline).toBe("2026-12-28T20:59:59.000Z");
    expect(eventBody({ ...draft, registrationDeadline: "2026-12-29" }).registrationDeadline).toBe("2026-12-29T19:00:00.000Z");
  });
});

describe("eventChanges", () => {
  it("değişmeyen alanı göndermez", () => {
    expect(eventChanges(draft, { ...draft, title: "Film gecesi " })).toEqual({});
    expect(eventChanges(draft, { ...draft, capacity: null })).toEqual({ capacity: null });
  });

  it("tür değişince yeni alanı doldurur, eskisini boşaltır", () => {
    expect(eventChanges(draft, { ...draft, locationType: "ONLINE", location: "https://ornek.com/a" })).toEqual({
      locationType: "ONLINE",
      locationText: null,
      onlineUrl: "https://ornek.com/a",
    });
  });

  it("son kayıt günü etkinlik günüyse başlangıç saatiyle birlikte kayar", () => {
    const before = { ...draft, registrationDeadline: draft.date };
    expect(eventChanges(before, { ...before, start: "20:00" })).toEqual({
      startsAt: "2026-12-29T17:00:00.000Z",
      registrationDeadline: "2026-12-29T17:00:00.000Z",
    });
  });
});

describe("sameEvent", () => {
  it("boş program satırı ve sondaki boşluk değişiklik sayılmaz", () => {
    expect(sameEvent(draft, { ...draft, location: "B-204 ", program: [{ key: "a", time: "", text: "" }] })).toBe(true);
    expect(sameEvent(draft, { ...draft, program: [{ key: "a", time: "22:00", text: "Açılış" }] })).toBe(false);
    expect(sameEvent(draft, { ...draft, capacity: null })).toBe(false);
  });
});

describe("validateEvent", () => {
  const now = { date: "2026-12-26", time: "12:00" };
  const check = (patch: Partial<EventDraft>, publishing = false) => validateEvent({ ...draft, ...patch }, 4, now, publishing);

  it("ertesi gün biten etkinlik geçer", () => expect(check({}, true)).toEqual({}));

  it("aynı gün biten etkinlikte bitiş saati sonra olmalı", () => {
    expect(Object.keys(check({ endDate: draft.date }))).toEqual(["end"]);
    expect(Object.keys(check({ endDate: "2026-12-28" }))).toEqual(["endDate"]);
  });

  it("bugün geçmiş saat ve geçmiş gün kabul edilmez", () => {
    expect(Object.keys(check({ date: "2026-12-26", start: "12:00" }))).toEqual(["start"]);
    expect(Object.keys(check({ date: "2026-12-25" }))).toEqual(["date"]);
  });

  it("bağlantı https olmalı", () => {
    expect(check({ locationType: "ONLINE", location: "http://ornek.com" }).location).toBeDefined();
    expect(check({ locationType: "ONLINE", location: "https://ornek.com" }).location).toBeUndefined();
  });

  it("geçmiş son kayıt günü yalnızca yayımlarken engeller", () => {
    expect(check({ registrationDeadline: "2026-12-25" })).toEqual({});
    expect(check({ registrationDeadline: "2026-12-25" }, true).registrationDeadline).toBeDefined();
  });

  it("kontenjan kayıtlı sayısının altına inemez", () => expect(check({ capacity: 3 }).capacity).toBeDefined());
});

describe("istekler", () => {
  const path = eventPath("robotik", "e1");

  it("etkinliklerin bütün sayfalarını okur", async () => {
    const fetch = stub((url) => ({ items: [{ ...response, id: url.includes("page=2") ? "e2" : "e1" }], meta: { total: 51 } }));
    expect((await loadEvents("robotik")).map((e) => e.id)).toEqual(["e1", "e2"]);
    expect(fetch.mock.calls[0][0]).toBe("/api/v1/manage/robotik/events?limit=50&page=1");
  });

  it("oluştururken durumu, düzenlerken yalnızca değişeni gönderir", async () => {
    const fetch = stub(() => response);
    await createEvent("robotik", draft, "PUBLISHED");
    await saveEvent(path, draft, { ...draft, title: "Yeni ad" });
    expect(sent(fetch)).toMatchObject({ title: "Film gecesi", status: "PUBLISHED" });
    expect(fetch.mock.calls[1]).toMatchObject(["/api/v1/manage/robotik/events/e1", { method: "PATCH" }]);
    expect(sent(fetch, 1)).toEqual({ title: "Yeni ad" });
  });

  it("boş iptal nedeni gönderilmez", async () => {
    const fetch = stub(() => response);
    await cancelEvent(path, "  ");
    await cancelEvent(path, " Hava ");
    expect([sent(fetch), sent(fetch, 1)]).toEqual([{}, { reason: "Hava" }]);
  });

  it("yoklama: etkinlik ve kayıtlar birlikte okunur, işaret kaldırılabilir", async () => {
    const person = { id: "r1", fullName: "Ada A.", attended: true };
    const fetch = stub((url) => (url.includes("/registrations") ? { items: [person], meta: { total: 1 } } : response));
    expect(await loadRoll(path)).toMatchObject({ event: { id: "e1" }, registrations: [person] });
    await markAttendance(path, "r1", null);
    expect(fetch.mock.calls[2][0]).toBe("/api/v1/manage/robotik/events/e1/registrations/r1/attendance");
    expect(sent(fetch, 2)).toEqual({ attended: null });
  });
});

it("sunucunun alan adını formdaki kutuya çevirir", () => {
  expect(["startsAt", "onlineUrl", "title", "program.2.time"].map(eventFieldOf)).toEqual(["date", "location", "title", "program"]);
});
