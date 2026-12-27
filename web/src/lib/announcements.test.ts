import { afterEach, describe, expect, it, vi } from "vitest";
import { loadClubNews, loadLatestNews, type AnnouncementResponse } from "./announcements";

const item = (id: string, publishedAt: string, visibility: AnnouncementResponse["visibility"] = "PUBLIC"): AnnouncementResponse => ({
  id,
  title: `Duyuru ${id}`,
  content: "Metin",
  visibility,
  publishedAt,
});

const serve = (reply: (url: string) => unknown) =>
  vi.stubGlobal("fetch", async (url: string) => {
    const body = reply(url);
    return new Response(JSON.stringify(body ?? {}), { status: body ? 200 : 500 });
  });
afterEach(() => vi.unstubAllGlobals());

describe("loadClubNews", () => {
  it("bütün sayfaları okur, gizlenen duyuru sayısını ilk sayfadan alır", async () => {
    serve((url) => ({
      items: [url.includes("page=2") ? item("b", "2026-12-01T10:00:00Z") : item("a", "2026-12-09T22:30:00Z", "MEMBERS_ONLY")],
      meta: { total: 51 },
      membersOnlyCount: 2,
    }));
    const { items, hidden } = await loadClubNews("robotik");
    expect(hidden).toBe(2);
    expect(items.map((a) => a.id)).toEqual(["a", "b"]);
    // Gün Türkiye saatine göredir
    expect(items[0]).toMatchObject({ club: "robotik", body: "Metin", date: "2026-12-10", membersOnly: true });
  });
});

describe("loadLatestNews", () => {
  it("toplulukların en yeni üç duyurusunu birleştirir, okunamayan topluluğu atlar", async () => {
    serve((url) => {
      if (url.includes("/bozuk/")) return null;
      const items = url.includes("/robotik/")
        ? [item("r1", "2026-12-09T10:00:00Z"), item("r2", "2026-12-01T10:00:00Z")]
        : [item("s1", "2026-12-10T10:00:00Z"), item("s2", "2026-12-05T10:00:00Z")];
      return { items, meta: { total: 2 }, membersOnlyCount: 0 };
    });
    const news = await loadLatestNews("robotik,bozuk,satranc");
    expect(news.map((a) => [a.id, a.club])).toEqual([
      ["s1", "satranc"],
      ["r1", "robotik"],
      ["s2", "satranc"],
    ]);
  });
});
