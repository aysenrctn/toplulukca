import { afterEach, describe, expect, it, vi } from "vitest";
import {
  announcementChanges,
  announcementPath,
  createAnnouncement,
  loadAnnouncements,
  saveAnnouncement,
  setAnnouncementLive,
  toAdminAnnouncement,
  validateAnnouncement,
  type AnnouncementDraft,
  type ManagedAnnouncementResponse,
} from "./manage-announcements";

const response: ManagedAnnouncementResponse = {
  id: "d1",
  title: "Dolap anahtarları",
  content: "Aldığınız parçayı listeye yazın.",
  visibility: "MEMBERS_ONLY",
  status: "UNPUBLISHED",
  publishedAt: "2026-12-28T21:30:00.000Z",
};
const draft: AnnouncementDraft = { title: response.title, content: response.content, visibility: "MEMBERS_ONLY" };

const stub = (reply: (url: string) => unknown) => {
  const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url) =>
    new Response(JSON.stringify(reply(url))),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
};
const sent = (fetch: ReturnType<typeof stub>, i = 0) => JSON.parse(String(fetch.mock.calls[i][1]?.body));
afterEach(() => vi.unstubAllGlobals());

it("yayın anını Türkiye gününe çevirir", () => {
  expect(toAdminAnnouncement(response)).toEqual({ id: "d1", ...draft, status: "UNPUBLISHED", publishedAt: "2026-12-29" });
});

describe("announcementChanges", () => {
  it("değişmeyen alanı ve kenardaki boşluğu göndermez", () => {
    expect(announcementChanges(draft, { ...draft, title: `${draft.title} ` })).toEqual({});
  });

  it("yalnızca değişen alanı gönderir", () => {
    expect(announcementChanges(draft, { ...draft, visibility: "PUBLIC" })).toEqual({ visibility: "PUBLIC" });
  });
});

it("boşluktan oluşan başlık ve metin kabul edilmez", () => {
  expect(validateAnnouncement(draft)).toEqual({});
  expect(Object.keys(validateAnnouncement({ ...draft, title: " ", content: "\n" }))).toEqual(["title", "content"]);
});

describe("istekler", () => {
  const path = announcementPath("robotik", "d1");

  it("bütün sayfaları okur", async () => {
    const fetch = stub((url) => ({ items: [{ ...response, id: url.includes("page=2") ? "d2" : "d1" }], meta: { total: 51 } }));
    expect((await loadAnnouncements("robotik")).map((a) => a.id)).toEqual(["d1", "d2"]);
    expect(fetch.mock.calls[0][0]).toBe("/api/v1/manage/robotik/announcements?limit=50&page=1");
  });

  it("oluştururken kimin göreceğini de, düzenlerken yalnızca değişeni gönderir", async () => {
    const fetch = stub(() => response);
    await createAnnouncement("robotik", { ...draft, title: ` ${draft.title} ` });
    await saveAnnouncement(path, draft, { ...draft, content: "Yeni metin" });
    expect(fetch.mock.calls[0]).toMatchObject(["/api/v1/manage/robotik/announcements", { method: "POST" }]);
    expect(sent(fetch)).toEqual(draft);
    expect(fetch.mock.calls[1]).toMatchObject(["/api/v1/manage/robotik/announcements/d1", { method: "PATCH" }]);
    expect(sent(fetch, 1)).toEqual({ content: "Yeni metin" });
  });

  it("yayımlama ve yayından kaldırma ayrı uçlardır", async () => {
    const fetch = stub(() => response);
    await setAnnouncementLive(path, false);
    await setAnnouncementLive(path, true);
    expect(fetch.mock.calls.map(([url, init]) => [url, init?.method])).toEqual([
      ["/api/v1/manage/robotik/announcements/d1/unpublish", "POST"],
      ["/api/v1/manage/robotik/announcements/d1/publish", "POST"],
    ]);
  });
});
