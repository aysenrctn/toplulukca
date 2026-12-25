import { api } from "./api";
import { dayOf } from "./format";
import type { ApplicationQuestion, Category, Club, ClubSummary, Membership, MyMembership, Tint } from "./types";

/* Topluluk ve üyelik uçları (plan 7.4, 7.5, 14.1). Yanıt türleri backend'deki DTO'larla aynıdır. */

type MembershipStatus = "NONE" | "PENDING" | "APPROVED" | "REJECTED" | "LEFT";

export type ViewerResponse = {
  membershipStatus: MembershipStatus;
  role: "MEMBER" | "ADMIN" | null;
  appliedAt: string | null;
};

export type CommunityListItem = {
  slug: string;
  name: string;
  shortDescription: string;
  category: string;
  brandColor: Tint;
  memberCount: number;
  viewer: Pick<ViewerResponse, "membershipStatus" | "role"> | null;
};

export type CommunityResponse = Omit<CommunityListItem, "viewer"> & {
  description: string;
  audience: string | null;
  joinCondition: string | null;
  meetingFrequency: string | null;
  applicationQuestions: ApplicationQuestion[];
  viewer: ViewerResponse | null;
};

/** GET /me/memberships öğesi */
export type MyMembershipResponse = {
  community: { name: string; slug: string; brandColor: Tint; isActive: boolean };
  status: MembershipStatus;
  role: ViewerResponse["role"];
  appliedAt: string;
};

type Page<T> = { items: T[]; meta: { total: number } };

/** Kategori anahtarları ve adları backend'deki CATEGORIES listesiyle aynı olmalı */
const CATEGORY_LABEL: Record<string, Category> = {
  teknoloji: "Teknoloji",
  "sanat-kultur": "Sanat ve kültür",
  "spor-doga": "Spor ve doğa",
  "sosyal-sorumluluk": "Sosyal sorumluluk",
  kariyer: "Kariyer",
  denizcilik: "Denizcilik",
};

/** Dar yerlerde gösterilen ad: "Robotik Topluluğu" yerine "Robotik" */
export function shortNameOf(name: string): string {
  return name.trim().replace(/\s+(Topluluğu|Kulübü)$/u, "") || name;
}

/** Logo yerine gösterilen iki harf: ilk iki kelimeden, tek kelimede ilk iki harften */
export function clubInitials(name: string): string {
  const words = shortNameOf(name)
    .split(/\s+/)
    .filter((w) => /^[\p{L}\p{N}]/u.test(w) && !["ve", "ile"].includes(w.toLocaleLowerCase("tr-TR")));
  const picked = words.length > 1 ? words.slice(0, 2).map((w) => [...w][0]) : [...(words[0] ?? "")].slice(0, 2);
  return picked.join("").toLocaleUpperCase("tr-TR");
}

export function toMembership(viewer: { membershipStatus: MembershipStatus; role?: ViewerResponse["role"] } | null): Membership {
  switch (viewer?.membershipStatus) {
    case "PENDING":
      return "pending";
    case "APPROVED":
      return viewer.role === "ADMIN" ? "admin" : "member";
    case "REJECTED":
      return "rejected";
    default:
      return "none";
  }
}

/** Kişinin topluluktaki durumu; başvuru yanıtı da aynı biçimdedir */
export const toViewerState = (viewer: ViewerResponse | null): Pick<Club, "membership" | "appliedAt"> => ({
  membership: toMembership(viewer),
  appliedAt: viewer?.appliedAt ? dayOf(viewer.appliedAt) : undefined,
});

export const toClubSummary = (c: CommunityListItem): ClubSummary => ({
  slug: c.slug,
  name: c.name,
  short: shortNameOf(c.name),
  initials: clubInitials(c.name),
  tint: c.brandColor,
  category: CATEGORY_LABEL[c.category] ?? (c.category as Category),
  members: c.memberCount,
  summary: c.shortDescription,
  membership: toMembership(c.viewer),
});

export const toMyMembership = ({ community: c, status, role, appliedAt }: MyMembershipResponse): MyMembership => ({
  slug: c.slug,
  short: shortNameOf(c.name),
  initials: clubInitials(c.name),
  tint: c.brandColor,
  ...toViewerState({ membershipStatus: status, role, appliedAt }),
  inactive: !c.isActive,
});

export const toClub = (c: CommunityResponse): Club => ({
  ...toClubSummary(c),
  ...toViewerState(c.viewer),
  about: c.description.split(/\n+/).map((p) => p.trim()).filter(Boolean),
  requirement: c.audience ?? undefined,
  joinCondition: c.joinCondition ?? undefined,
  frequency: c.meetingFrequency ?? undefined,
  questions: c.applicationQuestions,
});

const PAGE_SIZE = 50; // backend'in izin verdiği en büyük sayfa

/** Listenin bütün sayfalarını okur. Okurken sıra değişirse aynı topluluk iki sayfada gelebilir; bir kez döner. */
async function loadAll<T, R extends { slug: string }>(path: string, map: (item: T) => R, signal?: AbortSignal): Promise<R[]> {
  const page = (n: number) => api<Page<T>>(`${path}?limit=${PAGE_SIZE}&page=${n}`, { signal });
  const first = await page(1);
  const rest = await Promise.all(
    Array.from({ length: Math.ceil(first.meta.total / PAGE_SIZE) - 1 }, (_, i) => page(i + 2)),
  );
  const items = [first, ...rest].flatMap((r) => r.items.map(map));
  return [...new Map(items.map((c) => [c.slug, c])).values()];
}

/** Bütün topluluklar: arama ve süzgeç tarayıcıda yapılır */
export const loadClubs = (_key: string, signal?: AbortSignal) => loadAll("/communities", toClubSummary, signal);

/** Kişinin bütün başvuruları ve üyelikleri, en yeni başvuru önce. Ayrıldığı topluluklar gelmez. */
export const loadMyMemberships = (_key: string, signal?: AbortSignal) => loadAll("/me/memberships", toMyMembership, signal);

const path = (slug: string) => `/communities/${encodeURIComponent(slug)}`;

export const loadClub = async (slug: string, signal?: AbortSignal) => toClub(await api<CommunityResponse>(path(slug), { signal }));

export const applyToClub = async (slug: string, body: unknown) =>
  toViewerState(await api<ViewerResponse>(`${path(slug)}/applications`, { method: "POST", body }));

/** Yanıt gövdesizdir. Daha önce reddedilmiş kişinin durumu yine "rejected" olur (plan 7.5); sayfa yeniden okunmalı. */
export const withdrawApplication = (slug: string) => api(`${path(slug)}/applications/mine`, { method: "DELETE" });

export const leaveClub = (slug: string) => api(`${path(slug)}/membership`, { method: "DELETE" });
