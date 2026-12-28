import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CommunityResponse } from "./communities";
import type { EventResponse } from "./event-api";
import { eventInfo, loadCommunityInfo, loadEventInfo, shorten } from "./page-info";

const event: EventResponse = {
  slug: "git-atolyesi",
  title: "Git atölyesi",
  startsAt: "2026-12-28T21:30:00.000Z",
  endsAt: "2026-12-28T23:00:00.000Z",
  locationType: "IN_PERSON",
  locationText: "B-204",
  registrationRule: "OPEN",
  status: "PUBLISHED",
  remainingSpots: null,
  community: { name: "Yazılım Kulübü", slug: "yazilim", brandColor: "plum" as EventResponse["community"]["brandColor"] },
  description: "İlk satır.\n\nİkinci satır.",
  bring: null,
  program: null,
  onlineUrl: null,
  registrationDeadline: null,
  cancelReason: null,
  viewer: { registrationStatus: "NONE", canRegister: false, blockedReason: "LOGIN_REQUIRED" },
};

describe("eventInfo", () => {
  it("ad, Türkiye saatiyle zaman, yer ve topluluğu yazar", () => {
    const description = "29 Aralık Salı, 00:30 · B-204 · Yazılım Kulübü. İlk satır. İkinci satır.";
    expect(eventInfo(event)).toEqual({
      title: "Git atölyesi",
      description,
      openGraph: { type: "website", locale: "tr_TR", siteName: "Toplulukça", title: "Git atölyesi", description },
    });
  });

  it("üyelere özel etkinliğin yerini, çevrim içi etkinliğin bağlantısını yazmaz", () => {
    expect(eventInfo({ ...event, registrationRule: "MEMBERS_ONLY" }).description).not.toContain("B-204");
    const online = eventInfo({ ...event, locationType: "ONLINE", locationText: null, onlineUrl: "https://ornek.test/oda" });
    expect(online.description).toContain("Çevrim içi");
    expect(JSON.stringify(online)).not.toContain("ornek.test");
  });

  it("iptali en başta söyler", () => {
    expect(eventInfo({ ...event, status: "CANCELLED" }).description).toMatch(/^İptal edildi\. 29 Aralık/);
  });
});

describe("shorten", () => {
  it("kelime sınırında keser", () => {
    expect(shorten("bir  iki\nüç")).toBe("bir iki üç");
    expect(shorten("bir iki, üç dört", 11)).toBe("bir iki…");
  });

  it("boşluksuz metinde emojiyi ikiye bölmez", () => {
    expect(shorten("abc😀def", 4)).toBe("abc…");
  });
});

describe("okuma", () => {
  beforeEach(() => vi.stubEnv("API_ORIGIN", "http://api.test"));
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("topluluğu oturum bilgisi göndermeden okur", async () => {
    const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () =>
      Response.json({ name: "Yazılım Kulübü", shortDescription: "Birlikte kod yazıyoruz." } as CommunityResponse),
    );
    vi.stubGlobal("fetch", fetch);
    expect(await loadCommunityInfo("yazilim")).toMatchObject({ title: "Yazılım Kulübü", description: "Birlikte kod yazıyoruz." });
    expect(fetch.mock.calls[0][0]).toBe("http://api.test/api/v1/communities/yazilim");
    expect(fetch.mock.calls[0][1]).not.toHaveProperty("headers");
  });

  it.each([
    ["kayıt yoksa", async () => Response.json({ code: "NOT_FOUND" }, { status: 404 })],
    ["API kapalıysa", async () => Promise.reject(new TypeError("fetch failed"))],
    ["yanıt JSON değilse", async () => new Response("<html>")],
  ])("%s genel başlığa döner", async (_, reply) => {
    vi.stubGlobal("fetch", vi.fn(reply));
    expect(await loadEventInfo("yok")).toEqual({ title: "Etkinlik" });
    expect(await loadCommunityInfo("yok")).toEqual({ title: "Topluluk" });
  });
});
