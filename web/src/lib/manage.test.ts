import { afterEach, describe, expect, it, vi } from "vitest";
import { mergeById, nextPage } from "./list";
import {
  applicationsPath,
  changePermissions,
  decideApplication,
  fieldOf,
  loadAdmins,
  loadAllApplications,
  loadManaged,
  loadMembers,
  membersPath,
  pageChanges,
  toApplication,
  type ApplicationResponse,
} from "./manage";
import type { Admin } from "./admin-types";
import { lastAdminBlock } from "./admin";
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

describe("yöneticiler", () => {
  it("izni veren artık yönetici değilse onu listede bulunmayan biri gibi gösterir", async () => {
    stub(() => ({
      items: [
        { id: "ben", fullName: "Ece B.", isMe: true, permissions: [{ permission: "ADMINS", source: "PLATFORM", grantedBy: null }] },
        {
          id: "o",
          fullName: "Can D.",
          isMe: false,
          permissions: [
            { permission: "EVENTS", source: "ADMIN", grantedBy: "ben" },
            { permission: "MEMBERS", source: "FORMER_ADMIN", grantedBy: null },
          ],
        },
      ],
    }));
    const { admins, me } = await loadAdmins("r");
    expect(me).toBe("ben");
    expect(admins[0].grants[0].grantedBy).toBeNull();
    expect(admins[1].grants[0].grantedBy).toBe("ben");
    const former = admins[1].grants[1].grantedBy;
    expect(former).toBeTruthy();
    expect(admins.some((a) => a.id === former)).toBe(false);
    expect(lastAdminBlock(admins, me)).toBe("LAST_ADMIN_MANAGER");
  });

  const admin: Admin = {
    id: "o",
    fullName: "Can D.",
    grants: [
      { permission: "EVENTS", grantedBy: "ben" },
      { permission: "ADMINS", grantedBy: "ben" },
    ],
  };
  const calls = (fetch: ReturnType<typeof stub>) =>
    fetch.mock.calls.map(([url, init]) => [init?.method, url.replace("/api/v1/manage/r/admins/o/permissions", ""), init?.body]);

  it("önce yeni izinleri verir, sonra kalkanları tek tek geri alır; ADMINS en önde", async () => {
    const fetch = stub(() => ({}));
    await changePermissions("r", admin, ["MEMBERS"]);
    expect(calls(fetch)).toEqual([
      ["POST", "", '{"permissions":["MEMBERS"]}'],
      ["DELETE", "/ADMINS", undefined],
      ["DELETE", "/EVENTS", undefined],
    ]);
  });

  it("geri alınan izin zaten yoksa sürdürür, başka hatada durur", async () => {
    const reply = (status: number, code: string) => {
      const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () =>
        new Response(JSON.stringify({ statusCode: status, code, message: "" }), { status }),
      );
      vi.stubGlobal("fetch", fetch);
      return fetch;
    };
    const missing = reply(404, "NOT_FOUND");
    await changePermissions("r", admin, []);
    expect(missing).toHaveBeenCalledTimes(2);
    const refused = reply(409, "LAST_ADMIN_MANAGER");
    await expect(changePermissions("r", admin, [])).rejects.toMatchObject({ code: "LAST_ADMIN_MANAGER" });
    expect(refused).toHaveBeenCalledTimes(1);
  });
});

describe("topluluk sayfası", () => {
  const before = {
    page: {
      shortDescription: "k",
      description: "d",
      category: "Teknoloji" as const,
      brandColor: "sage" as const,
      audience: "",
      joinCondition: "",
      meetingFrequency: "",
    },
    questions: [
      { id: "s1", text: "Bir?" },
      { id: "s2", text: "İki?" },
    ],
  };

  it("yalnızca değişeni gönderir, kategoriyi anahtara çevirir", () => {
    expect(pageChanges(before, before)).toEqual({});
    const page = { ...before.page, category: "Spor ve doğa" as const, audience: "Herkes" };
    expect(pageChanges(before, { ...before, page })).toEqual({ category: "spor-doga", audience: "Herkes" });
  });

  it("soruların tamamını yeni sırasıyla gönderir; yeni sorunun kimliği gitmez", () => {
    const questions = [before.questions[1], { id: "yeni-1", text: "Üç?" }];
    expect(pageChanges(before, { ...before, questions })).toEqual({
      applicationQuestions: [{ id: "s2", text: "İki?" }, { text: "Üç?" }],
    });
  });

  it("sorudaki doğrulama hatasını o sorunun kutusuna bağlar", () => {
    expect(fieldOf("applicationQuestions.1.text", before.questions)).toBe("s2");
    expect(fieldOf("shortDescription", before.questions)).toBe("shortDescription");
  });
});
