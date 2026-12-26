import { afterEach, describe, expect, it, vi } from "vitest";
import type { Permission, PermissionSource, PlatformAdmin } from "./admin-types";
import {
  changeCommunity,
  communitiesPath,
  loadCommunities,
  openCommunity,
  removeBlock,
  revokeBlock,
  revokePermission,
  type PlatformCommunityResponse,
} from "./platform";

const response: PlatformCommunityResponse = {
  id: "t1",
  name: "Satranç Topluluğu",
  slug: "satranc",
  shortDescription: "Her hafta oynuyoruz.",
  city: "Balıkesir",
  category: "spor-doga",
  isActive: true,
  admins: [{ userId: "u1", fullName: "Deniz A.", permissions: [{ permission: "ADMINS", source: "PLATFORM" }] }],
};

const stub = (reply: unknown) => {
  const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
    async () => new Response(JSON.stringify(reply)),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
};
afterEach(() => vi.unstubAllGlobals());

describe("platform istekleri", () => {
  it("liste adresi: durum yalnızca seçilince gönderilir, arama kırpılıp kodlanır", () => {
    expect(communitiesPath({ q: "", show: "all", limit: 25 })).toBe("/platform/communities?q=&limit=25");
    expect(communitiesPath({ q: " a&b ", show: "passive", limit: 25 })).toBe(
      "/platform/communities?q=a%26b&isActive=false&limit=25",
    );
  });

  it("listeyi ve sekme sayılarını okur, kategoriyi adıyla gösterir", async () => {
    stub({ items: [response], meta: { total: 1, statusCounts: { active: 1, passive: 2 } } });
    const list = await loadCommunities("/platform/communities?");
    expect(list).toMatchObject({ total: 1, counts: { active: 1, passive: 2 } });
    expect(list.items[0]).toMatchObject({ category: "Spor ve doğa", admins: [{ id: "u1", fullName: "Deniz A." }] });
  });

  it("topluluğu kategori anahtarıyla açar", async () => {
    const fetch = stub(response);
    await openCommunity({
      name: "Satranç Topluluğu",
      slug: "satranc",
      city: "Balıkesir",
      category: "Spor ve doğa",
      shortDescription: "Her hafta oynuyoruz.",
      adminEmail: "deniz@ornek.com",
    });
    const [url, init] = fetch.mock.calls[0];
    expect([url, init?.method]).toEqual(["/api/v1/platform/communities", "POST"]);
    expect(JSON.parse(String(init?.body))).toMatchObject({ category: "spor-doga", adminEmail: "deniz@ornek.com" });
  });

  it("yalnızca değişen alanı gönderir, izni kendi adresinden geri alır", async () => {
    const fetch = stub(response);
    await changeCommunity("t1", { isActive: false });
    await revokePermission("t1", "u1", "EVENTS");
    expect(fetch.mock.calls[0][1]?.body).toBe('{"isActive":false}');
    expect([fetch.mock.calls[1][0], fetch.mock.calls[1][1]?.method]).toEqual([
      "/api/v1/platform/communities/t1/admins/u1/permissions/EVENTS",
      "DELETE",
    ]);
  });
});

describe("geri alınamayanlar", () => {
  const admin = (id: string, ...given: [Permission, PermissionSource][]): PlatformAdmin => ({
    id,
    fullName: id,
    permissions: given.map(([permission, source]) => ({ permission, source })),
  });

  it("tek yönetici ve yönetici atayabilen tek kişi çıkarılamaz", () => {
    const a = admin("a", ["ADMINS", "PLATFORM"], ["EVENTS", "PLATFORM"]);
    const b = admin("b", ["EVENTS", "PLATFORM"]);
    expect(removeBlock([a], a)).toContain("Tek yönetici");
    expect(removeBlock([a, b], a)).toContain("atayabilen tek kişi");
    expect(removeBlock([a, b], b)).toBe("");
    expect(revokeBlock([a, b], a, "ADMINS")).toContain("atayabilen tek kişi");
    expect(revokeBlock([a, b], a, "EVENTS")).toBe("");
  });

  it("topluluğun verdiği izni platform geri alamaz; veren ayrıldıysa yalnızca başka atayabilen yokken alır", () => {
    const a = admin("a", ["ADMINS", "PLATFORM"], ["EVENTS", "FORMER_ADMIN"]);
    const b = admin("b", ["EVENTS", "ADMIN"], ["MEMBERS", "FORMER_ADMIN"]);
    expect(revokeBlock([a, b], b, "EVENTS")).not.toBe("");
    expect(revokeBlock([a, b], b, "MEMBERS")).not.toBe("");
    expect(revokeBlock([a, b], a, "EVENTS")).toBe("");
  });
});
