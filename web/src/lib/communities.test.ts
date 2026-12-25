import { afterEach, describe, expect, it, vi } from "vitest";
import { clubInitials, loadClubs, loadMyMemberships, shortNameOf, toClub, toMembership, type CommunityListItem, type CommunityResponse, type MyMembershipResponse } from "./communities";
import { dayOf, sentOn } from "./format";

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

describe("loadMyMemberships", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("başvuru ve üyelikleri arayüzdeki biçime çevirir, pasif topluluğu işaretler", async () => {
    const mine = (slug: string, rest: Partial<MyMembershipResponse>, isActive = true): MyMembershipResponse => ({
      community: { slug, name: "Yazılım ve Bilişim Kulübü", brandColor: "sage", isActive },
      status: "PENDING",
      role: null,
      appliedAt: "2026-12-23T22:30:00.000Z",
      ...rest,
    });
    const items = [mine("a", {}), mine("b", { status: "REJECTED" }), mine("c", { status: "APPROVED", role: "ADMIN" }, false)];
    const fetch = vi.fn(async (url: string) => new Response(JSON.stringify({ items, meta: { total: url ? 3 : 0 } })));
    vi.stubGlobal("fetch", fetch);
    const list = await loadMyMemberships("kisi");
    expect(fetch.mock.calls[0][0]).toContain("/me/memberships?limit=50&page=1");
    expect(list.map((m) => [m.slug, m.membership, m.inactive])).toEqual([
      ["a", "pending", false],
      ["b", "rejected", false],
      ["c", "admin", true],
    ]);
    expect(list[0]).toMatchObject({ short: "Yazılım ve Bilişim", initials: "YB", tint: "sage", appliedAt: "2026-12-24" });
  });
});

it("sentOn bugünü ayırır", () => {
  expect(sentOn("2026-12-24", "2026-12-24")).toBe("Bugün");
  expect(sentOn("2026-12-03", "2026-12-24")).toBe("3 Aralık tarihinde");
});
