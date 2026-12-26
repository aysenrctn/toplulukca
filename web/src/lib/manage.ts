import type {
  Admin,
  Application,
  ApplicationStatus,
  CommunityPage,
  Member,
  PanelCommunity,
  Permission,
} from "./admin-types";
import { api } from "./api";
import { isApiError } from "./api-errors";
import { categoryKeyOf, categoryOf, shortNameOf } from "./communities";
import { dayOf } from "./format";
import { loadAll, type Page } from "./pages";
import type { ApplicationQuestion, Tint } from "./types";

/* Yönetim paneli uçları (plan 7.3-7.5). Hangi bölümün açık olduğunu izinler belirler; asıl kontrol her istekte sunucudadır. */

type ManagedCommunityResponse = { slug: string; name: string; permissions: Permission[]; isActive: boolean };

export type OverviewResponse = {
  memberCount: number;
  /** İzni olmayan bölüm null döner */
  applications: { pendingCount: number; oldestPendingAppliedAt: string | null } | null;
  upcomingEvents: { slug: string; title: string; startsAt: string; status: "DRAFT" | "PUBLISHED" | "CANCELLED" }[] | null;
};

export type ApplicationResponse = {
  id: string;
  status: ApplicationStatus;
  appliedAt: string;
  decidedAt: string | null;
  applicant: { fullName: string };
  answers: Application["answers"];
};

export type MemberCounts = { members: number; admins: number; joinedThisMonth: number };

export const managePath = (slug: string) => `/manage/${encodeURIComponent(slug)}`;

export const toApplication = ({ applicant, appliedAt, decidedAt, ...a }: ApplicationResponse): Application => ({
  ...a,
  fullName: applicant.fullName,
  appliedAt: dayOf(appliedAt),
  decidedAt: decidedAt ? dayOf(decidedAt) : undefined,
});

const toMember = (m: Member): Member => ({ ...m, joinedAt: dayOf(m.joinedAt) });

/** Kişinin yönettiği topluluklar, izinleriyle. Pasif topluluk da gelir. */
export async function loadManaged(_key: string, signal?: AbortSignal): Promise<PanelCommunity[]> {
  const { items } = await api<{ items: ManagedCommunityResponse[] }>("/me/managed-communities", { signal });
  return items.map(({ slug, name, permissions, isActive }) => ({
    slug,
    name,
    short: shortNameOf(name),
    permissions,
    inactive: !isActive,
  }));
}

export const loadOverview = (slug: string, signal?: AbortSignal) => api<OverviewResponse>(`${managePath(slug)}/overview`, { signal });

/* Liste adresleri useList'in anahtarıdır: süzgeç değişince adres, adres değişince liste değişir. */
export const applicationsPath = (slug: string, status: ApplicationStatus, limit = 50) =>
  `${managePath(slug)}/applications?${new URLSearchParams({ status, limit: String(limit) })}`;

const QUERY_MAX_LENGTH = 100; // backend daha uzun aramayı reddeder

type MemberQuery = { q?: string; sort?: "name" | "newest"; limit?: number };
export const membersPath = (slug: string, { q = "", sort = "name", limit = 25 }: MemberQuery) =>
  `${managePath(slug)}/members?${new URLSearchParams({ q: q.trim().slice(0, QUERY_MAX_LENGTH), sort, limit: String(limit) })}`;

export async function loadApplications(path: string, signal?: AbortSignal) {
  const { items, meta } = await api<Page<ApplicationResponse>>(path, { signal });
  return { items: items.map(toApplication), total: meta.total };
}

export async function loadMembers(path: string, signal?: AbortSignal) {
  const { items, meta, counts } = await api<Page<Member> & { counts: MemberCounts }>(path, { signal });
  return { items: items.map(toMember), total: meta.total, counts };
}

/** Karar bir kez verilir; verilmişse APPLICATION_ALREADY_DECIDED, geri çekilmişse NOT_FOUND gelir. */
export const decideApplication = (slug: string, id: string, decision: "APPROVED" | "REJECTED") =>
  api<ApplicationResponse>(`${managePath(slug)}/applications/${id}/${decision === "APPROVED" ? "approve" : "reject"}`, {
    method: "POST",
  });

/* İndirilen dosyalar için listenin tamamı */
export const loadAllMembers = async (slug: string) =>
  (await loadAll<Member>(`${managePath(slug)}/members`, (m) => m.id)).map(toMember);

export const loadAllApplications = async (slug: string) =>
  (
    await Promise.all(
      (["PENDING", "APPROVED", "REJECTED"] as const).map((status) =>
        loadAll<ApplicationResponse>(`${managePath(slug)}/applications?status=${status}`, (a) => a.id),
      ),
    )
  )
    .flat()
    .map(toApplication);

/* Yöneticiler ve izinleri (plan 3.4, 7.5) */

type AdminListResponse = {
  items: {
    id: string;
    fullName: string;
    isMe: boolean;
    permissions: { permission: Permission; source: "PLATFORM" | "ADMIN" | "FORMER_ADMIN"; grantedBy: string | null }[];
  }[];
};

/** Veren artık yönetici değilse backend kimliğini göndermez; listede bulunmayan bu değer onun yerine geçer */
const FORMER_ADMIN = "eski-yonetici";

export type AdminRoster = { admins: Admin[]; /** Oturumdaki kişinin üyelik kimliği */ me: string };

export async function loadAdmins(slug: string, signal?: AbortSignal): Promise<AdminRoster> {
  const { items } = await api<AdminListResponse>(`${managePath(slug)}/admins`, { signal });
  return {
    me: items.find((a) => a.isMe)?.id ?? "",
    admins: items.map(({ id, fullName, permissions }) => ({
      id,
      fullName,
      grants: permissions.map(({ permission, source, grantedBy }) => ({
        permission,
        grantedBy: source === "FORMER_ADMIN" ? FORMER_ADMIN : grantedBy,
      })),
    })),
  };
}

/** Yönetici yapılabilecek üyeler, ada göre */
export const loadCandidates = async (slug: string, signal?: AbortSignal) =>
  (await loadAll<Member>(`${managePath(slug)}/members?role=MEMBER`, (m) => m.id, signal)).map(toMember);

export const makeAdmin = (slug: string, id: string, permissions: Permission[]) =>
  api<AdminListResponse>(`${managePath(slug)}/members/${id}/admin`, { method: "POST", body: { permissions } });

/**
 * Yöneticinin izinlerini istenen hâle getirir. Her izin ayrı istekle geri alınır; arada hata olursa
 * öncekiler geçerli kalır, liste yeniden okunmalıdır. Son izni de alınan kişi üyeliğe döner.
 */
export async function changePermissions(slug: string, admin: Admin, wanted: Permission[]) {
  const before = admin.grants.map((g) => g.permission);
  const added = wanted.filter((p) => !before.includes(p));
  // Reddedilebilecek tek izin ADMINS (son yönetici kuralı); önce o denenir ki yarım kalmasın.
  const removed = before.filter((p) => !wanted.includes(p)).sort((a, b) => +(b === "ADMINS") - +(a === "ADMINS"));
  const path = `${managePath(slug)}/admins/${admin.id}/permissions`;
  if (added.length) await api<AdminListResponse>(path, { method: "POST", body: { permissions: added } });
  for (const p of removed)
    await api(`${path}/${p}`, { method: "DELETE" }).catch((e: unknown) => {
      // Başkası bu sırada geri almış: istenen zaten olmuş.
      if (!isApiError(e, "NOT_FOUND")) throw e;
    });
}

/** Yöneticiliği bırakır, topluluğun üyesi olarak kalır */
export const stepDown = (slug: string) => api(`${managePath(slug)}/admins/me`, { method: "DELETE" });

/* Topluluk sayfası (plan 7.4). Ad ve adres burada yoktur, onları platform yöneticisi değiştirir. */

export type PageData = { page: CommunityPage; questions: ApplicationQuestion[] };

type EditableResponse = {
  shortDescription: string;
  description: string;
  category: string;
  brandColor: Tint;
  audience: string | null;
  joinCondition: string | null;
  meetingFrequency: string | null;
  applicationQuestions: ApplicationQuestion[];
};

const toPageData = (c: EditableResponse): PageData => ({
  page: {
    shortDescription: c.shortDescription,
    description: c.description,
    category: categoryOf(c.category),
    brandColor: c.brandColor,
    audience: c.audience ?? "",
    joinCondition: c.joinCondition ?? "",
    meetingFrequency: c.meetingFrequency ?? "",
  },
  questions: c.applicationQuestions,
});

export const loadPage = async (slug: string, signal?: AbortSignal) =>
  toPageData(await api<EditableResponse>(`${managePath(slug)}/community`, { signal }));

/** Yalnızca değişen alanlar: aynı anda başka yöneticinin değiştirdiği alanın üstüne yazılmaz. */
export function pageChanges(before: PageData, after: PageData) {
  const { category, ...rest } = after.page;
  const changes: Record<string, unknown> = Object.fromEntries(
    Object.entries(rest).filter(([k, v]) => v !== before.page[k as keyof CommunityPage]),
  );
  if (category !== before.page.category) changes.category = categoryKeyOf(category);
  if (JSON.stringify(after.questions) !== JSON.stringify(before.questions)) {
    // Yeni sorunun kimliğini sunucu verir.
    const known = new Set(before.questions.map((q) => q.id));
    changes.applicationQuestions = after.questions.map(({ id, text }) => (known.has(id) ? { id, text } : { text }));
  }
  return changes;
}

export const savePage = async (slug: string, before: PageData, after: PageData) =>
  toPageData(await api<EditableResponse>(`${managePath(slug)}/community`, { method: "PATCH", body: pageChanges(before, after) }));

/** Doğrulama hatasındaki alanı formdaki kutunun adına çevirir; sorularda kutunun adı sorunun kimliğidir */
export function fieldOf(field: string, questions: ApplicationQuestion[]): string {
  const i = /^applicationQuestions\.(\d+)/.exec(field)?.[1];
  return i === undefined ? field : (questions[+i]?.id ?? field);
}
