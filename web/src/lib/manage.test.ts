import { afterEach, describe, expect, it, vi } from "vitest";
import { mergeById, nextPage } from "./list";
import {
  applicationsPath,
  decideApplication,
  loadAllApplications,
  loadManaged,
  loadMembers,
  membersPath,
  toApplication,
  type ApplicationResponse,
} from "./manage";
import { timeOf } from "./format";

const application = (id: string, rest: Partial<ApplicationResponse> = {}): ApplicationResponse => ({
  id,
  status: "PENDING",
  appliedAt: "2026-12-23T22:30:00.000Z",
  decidedAt: null,
  applicant: { fullName: "Deniz A." },
  answers: [],
  ...rest,
});

const stub = (reply: (url: string) => unknown) => {
  const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url) =>
    new Response(JSON.stringify(reply(url))),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
};
afterEach(() => vi.unstubAllGlobals());

describe("liste adresleri", () => {
  it("süzgeci ve sayfa boyutunu taşır, arama metnini kodlar", () => {
    expect(applicationsPath("robotik", "PENDING")).toBe("/manage/robotik/applications?status=PENDING&limit=50");
    expect(membersPath("robotik", { q: " Işıl & Can " })).toBe(
      "/manage/robotik/members?q=I%C5%9F%C4%B1l+%26+Can&sort=name&limit=25",
    );
  });
});

describe("yanıtlar", () => {
  it("başvuruyu Türkiye gününe çevirir", () => {
    expect(toApplication(application("a"))).toEqual({
      id: "a",
      status: "PENDING",
      fullName: "Deniz A.",
      appliedAt: "2026-12-24",
      decidedAt: undefined,
      answers: [],
    });
  });

  it("yönetilen toplulukta izinleri ve pasifliği korur", async () => {
    stub(() => ({ items: [{ id: "1", slug: "r", name: "Robotik Topluluğu", brandColor: "sage", permissions: ["ADMINS"], isActive: false }] }));
    expect(await loadManaged("kisi")).toEqual([
      { slug: "r", name: "Robotik Topluluğu", short: "Robotik", permissions: ["ADMINS"], inactive: true },
    ]);
  });

  it("üye sayılarını listeyle birlikte verir", async () => {
    const counts = { members: 9, admins: 2, joinedThisMonth: 1 };
    stub(() => ({ items: [{ id: "u", fullName: "Ece B.", role: "MEMBER", joinedAt: "2026-12-01T09:00:00Z" }], meta: { total: 9 }, counts }));
    const page = await loadMembers("/manage/r/members?limit=1");
    expect([page.total, page.counts, page.items[0].joinedAt]).toEqual([9, counts, "2026-12-01"]);
  });
});

it("karar doğru uca POST edilir", async () => {
  const fetch = stub(() => application("a"));
  await decideApplication("robotik", "a", "APPROVED");
  await decideApplication("robotik", "b", "REJECTED");
  expect(fetch.mock.calls.map(([url, init]) => [init?.method, url])).toEqual([
    ["POST", "/api/v1/manage/robotik/applications/a/approve"],
    ["POST", "/api/v1/manage/robotik/applications/b/reject"],
  ]);
});

it("indirilen başvuru listesi üç durumu da içerir", async () => {
  const fetch = stub((url) => ({ items: [application(new URL(url, "http://x").searchParams.get("status")!)], meta: { total: 1 } }));
  expect((await loadAllApplications("r")).map((a) => a.id)).toEqual(["PENDING", "APPROVED", "REJECTED"]);
  expect(fetch.mock.calls[0][0]).toBe("/api/v1/manage/r/applications?status=PENDING&limit=50&page=1");
});

describe("sayfa sayfa liste", () => {
  it("kayıt eksildiyse son sayfayı yeniden ister", () => {
    expect([nextPage(50, 50), nextPage(49, 50), nextPage(100, 50)]).toEqual([2, 1, 3]);
  });

  it("görünen kaydı ikinci kez eklemez", () => {
    expect(mergeById([{ id: "a" }, { id: "b" }], [{ id: "b" }, { id: "c" }]).map((x) => x.id)).toEqual(["a", "b", "c"]);
  });
});

it("timeOf saati Türkiye'ye göre yazar", () => {
  expect(timeOf("2026-12-24T12:30:00Z")).toBe("15:30");
});
