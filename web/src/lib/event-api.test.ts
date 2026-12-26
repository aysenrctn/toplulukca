import { afterEach, describe, expect, it, vi } from "vitest";
import { asVisitor, cancelRegistration, isOutdated, toEventPage, toMyRegistration, type EventResponse } from "./event-api";

const NOW = new Date("2026-12-10T12:00:00Z");

const response: EventResponse = {
  slug: "git-atolyesi-x7k2",
  title: "Git Atölyesi",
  startsAt: "2026-12-16T12:30:00.000Z",
  endsAt: "2026-12-16T14:30:00.000Z",
  locationType: "IN_PERSON",
  locationText: "Konferans Salonu",
  registrationRule: "MEMBERS_ONLY",
  status: "PUBLISHED",
  remainingSpots: 3,
  community: { name: "Yazılım ve Bilişim Topluluğu", slug: "yazilim-bilisim", brandColor: "pink" },
  description: "İlk paragraf.\n\nİkinci paragraf.\n",
  bring: null,
  program: null,
  onlineUrl: null,
  registrationDeadline: "2026-12-15T20:59:00.000Z",
  cancelReason: null,
  viewer: { registrationStatus: "NONE", canRegister: true, blockedReason: null },
};

describe("toEventPage", () => {
  it("tarihleri Türkiye saatine çevirir, boş alanları yok sayar", () => {
    const { event, club, blocked, ongoing } = toEventPage(response, NOW);
    expect(event).toMatchObject({
      date: "2026-12-16",
      start: "15:30",
      end: "17:30",
      registrationDeadline: "2026-12-15",
      registrationDeadlineTime: "23:59",
      left: 3,
      membersOnly: true,
      cancelled: false,
      registration: "none",
      description: ["İlk paragraf.", "İkinci paragraf."],
    });
    expect(event.endDate).toBeUndefined();
    expect(event.bring).toBeUndefined();
    expect(club.short).toBe("Yazılım ve Bilişim");
    expect(blocked).toBeNull();
    expect(ongoing).toBe(false);
  });

  it("gece yarısını geçen etkinlikte bitiş gününü verir", () => {
    const { event } = toEventPage({ ...response, startsAt: "2026-12-16T19:00:00Z", endsAt: "2026-12-16T23:00:00Z" }, NOW);
    expect(event).toMatchObject({ date: "2026-12-16", start: "22:00", end: "02:00", endDate: "2026-12-17" });
  });

  it("sınırsız kontenjanı dolu etkinlikten ayırır", () => {
    expect(toEventPage({ ...response, remainingSpots: null }, NOW).event.left).toBeUndefined();
    expect(toEventPage({ ...response, remainingSpots: 0 }, NOW).event.left).toBe(0);
  });

  it("başlamış ama bitmemiş etkinlik sürüyor sayılır", () => {
    expect(toEventPage(response, new Date("2026-12-16T12:30:00Z")).ongoing).toBe(true);
    expect(toEventPage(response, new Date("2026-12-16T14:30:00Z")).ongoing).toBe(false);
  });
});

describe("asVisitor", () => {
  const registered = toEventPage(
    {
      ...response,
      onlineUrl: "https://ornek.test/oda",
      viewer: { registrationStatus: "REGISTERED", canRegister: false, blockedReason: "ALREADY_REGISTERED" },
    },
    NOW,
  );

  it("çıkış yapılınca kayıt, bağlantı ve üyelere özel yer kalkar", () => {
    const { event, blocked } = asVisitor(registered);
    expect(blocked).toBe("LOGIN_REQUIRED");
    expect(event).toMatchObject({ registration: "none", onlineUrl: undefined, place: undefined });
  });

  it("herkese açık etkinliğin yeri kalır", () => {
    const open = { ...registered, event: { ...registered.event, membersOnly: false } };
    expect(asVisitor(open).event.place).toBe("Konferans Salonu");
  });

  it("etkinliğin kendi durumu değişmez", () => {
    for (const blocked of ["EVENT_CANCELLED", "EVENT_PAST", "REGISTRATION_CLOSED"] as const)
      expect(asVisitor({ ...registered, blocked }).blocked).toBe(blocked);
  });
});

describe("isOutdated", () => {
  it("giriş yapılınca ya da e-posta doğrulanınca eski yanıt yeniden okunur", () => {
    expect(isOutdated("LOGIN_REQUIRED", { emailVerified: false })).toBe(true);
    expect(isOutdated("EMAIL_NOT_VERIFIED", { emailVerified: true })).toBe(true);
  });

  it("engel sürüyorsa yeniden okunmaz", () => {
    expect(isOutdated("LOGIN_REQUIRED", null)).toBe(false);
    expect(isOutdated("EMAIL_NOT_VERIFIED", { emailVerified: false })).toBe(false);
    expect(isOutdated("EVENT_FULL", { emailVerified: true })).toBe(false);
    expect(isOutdated(null, { emailVerified: true })).toBe(false);
  });
});

describe("toMyRegistration", () => {
  const item = { ...response, community: { ...response.community, isActive: true } };

  it("son kayıt anının kendisi hâlâ açıktır", () => {
    expect(toMyRegistration(item, new Date("2026-12-15T20:59:00Z")).closed).toBe(false);
    expect(toMyRegistration(item, new Date("2026-12-15T20:59:01Z")).closed).toBe(true);
    expect(toMyRegistration({ ...item, registrationDeadline: null }, NOW).closed).toBe(false);
  });

  it("başladığı anda iptal edilemez, kapalı topluluk işaretlenir", () => {
    expect(toMyRegistration(item, NOW)).toMatchObject({ started: false, inactive: false });
    const later = toMyRegistration({ ...item, community: { ...item.community, isActive: false } }, new Date(response.startsAt));
    expect(later).toMatchObject({ started: true, inactive: true });
  });
});

describe("cancelRegistration", () => {
  afterEach(() => vi.unstubAllGlobals());
  const answer = (status: number, code?: string) =>
    vi.stubGlobal("fetch", async () => new Response(code ? JSON.stringify({ statusCode: status, code }) : null, { status }));
  const offline = () => Promise.reject(new Error("bağlantı yok"));

  it("iptal edilen ya da zaten olmayan kayıtta ekran yenilenir", async () => {
    for (const [status, code] of [[204], [404, "NOT_FOUND"]] as const) {
      answer(status, code);
      const reload = vi.fn(async () => {});
      expect(await cancelRegistration("a", reload, () => {})).toBe("cancelled");
      expect(reload).toHaveBeenCalledOnce();
    }
  });

  it("yenilenemezse eski kayıt elle kaldırılır", async () => {
    answer(204);
    const fallback = vi.fn();
    await cancelRegistration("a", offline, fallback);
    expect(fallback).toHaveBeenCalledOnce();
  });

  it("etkinlik başlamışsa kayıt kalır; güncel hâl okunamazsa hata söylenir", async () => {
    answer(409, "REGISTRATION_CLOSED");
    const fallback = vi.fn();
    expect(await cancelRegistration("a", async () => {}, fallback)).toBe("unchanged");
    await expect(cancelRegistration("a", offline, fallback)).rejects.toMatchObject({ code: "REGISTRATION_CLOSED" });
    expect(fallback).not.toHaveBeenCalled();
  });
});
