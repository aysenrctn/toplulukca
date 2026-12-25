import { afterEach, describe, expect, it, vi } from "vitest";
import { clubInitials, loadClubs, shortNameOf, toClub, toMembership, type CommunityListItem, type CommunityResponse } from "./communities";
import { dayOf } from "./format";

const item = (n: number): CommunityListItem => ({
  slug: `t-${n}`,
  name: `Deneme ${n} Topluluğu`,
  shortDescription: "Kısa",
  category: "teknoloji",
  brandColor: "sage",
  memberCount: n,
  viewer: null,
});

describe("kısa ad ve baş harfler", () => {
  it("sondaki Topluluğu/Kulübü sözcüğü kısa adda yazmaz", () => {
    expect(shortNameOf("Yazılım ve Bilişim Kulübü")).toBe("Yazılım ve Bilişim");
    expect(shortNameOf("Robotik Topluluğu")).toBe("Robotik");
    expect(shortNameOf("IEEE BANÜ")).toBe("IEEE BANÜ");
  });

  it("baş harfler Türkçe büyür, 've' sayılmaz", () => {
    expect(clubInitials("Yazılım ve Bilişim Topluluğu")).toBe("YB");
    expect(clubInitials("izcilik Kulübü")).toBe("İZ");
    expect(clubInitials("Sinema & Tiyatro Topluluğu")).toBe("ST");
  });
});

describe("toMembership", () => {
  it("backend durumlarını arayüzdeki duruma çevirir", () => {
    expect(toMembership(null)).toBe("none");
    expect(toMembership({ membershipStatus: "LEFT" })).toBe("none");
    expect(toMembership({ membershipStatus: "PENDING" })).toBe("pending");
    expect(toMembership({ membershipStatus: "REJECTED" })).toBe("rejected");
    expect(toMembership({ membershipStatus: "APPROVED", role: "MEMBER" })).toBe("member");
    expect(toMembership({ membershipStatus: "APPROVED", role: "ADMIN" })).toBe("admin");
  });
});

describe("toClub", () => {
  const response: CommunityResponse = {
    ...item(1),
    category: "sanat-kultur",
    description: "Birinci paragraf.\n\nİkinci paragraf.\n",
    audience: null,
    joinCondition: "Yönetici onayı",
    meetingFrequency: null,
    applicationQuestions: [{ id: "q1", text: "Neden?" }],
    viewer: { membershipStatus: "PENDING", role: null, appliedAt: "2026-12-23T22:30:00.000Z" },
  };

  it("paragrafları ayırır, boş bilgiyi atlar, başvuru gününü Türkiye saatiyle yazar", () => {
    const club = toClub(response);
    expect(club.about).toEqual(["Birinci paragraf.", "İkinci paragraf."]);
    expect(club.category).toBe("Sanat ve kültür");
    expect([club.requirement, club.joinCondition, club.frequency]).toEqual([undefined, "Yönetici onayı", undefined]);
    expect([club.membership, club.appliedAt]).toEqual(["pending", "2026-12-24"]);
  });
});

it("dayOf günü Türkiye saatine göre seçer", () => {
  expect(dayOf("2026-12-24T20:59:00Z")).toBe("2026-12-24");
  expect(dayOf("2026-12-24T21:00:00Z")).toBe("2026-12-25");
});

describe("loadClubs", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("bütün sayfaları okur, iki sayfada gelen topluluğu bir kez gösterir", async () => {
    const fetched: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      fetched.push(url);
      const page = Number(new URL(url, "http://x").searchParams.get("page"));
      const items = page === 1 ? Array.from({ length: 50 }, (_, i) => item(i)) : [item(49), item(50)];
      return new Response(JSON.stringify({ items, meta: { total: 52 } }));
    });
    const clubs = await loadClubs("communities");
    expect(fetched).toHaveLength(2);
    expect(clubs).toHaveLength(51);
  });

  it("topluluk yoksa tek istek atar", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ items: [], meta: { total: 0 } })));
    vi.stubGlobal("fetch", fetch);
    expect(await loadClubs("communities")).toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
