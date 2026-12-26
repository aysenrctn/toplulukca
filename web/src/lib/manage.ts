import type { Application, ApplicationStatus, Member, PanelCommunity, Permission } from "./admin-types";
import { api } from "./api";
import { shortNameOf } from "./communities";
import { dayOf } from "./format";
import { loadAll, type Page } from "./pages";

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

const base = (slug: string) => `/manage/${encodeURIComponent(slug)}`;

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

export const loadOverview = (slug: string, signal?: AbortSignal) => api<OverviewResponse>(`${base(slug)}/overview`, { signal });

/* Liste adresleri useList'in anahtarıdır: süzgeç değişince adres, adres değişince liste değişir. */
export const applicationsPath = (slug: string, status: ApplicationStatus, limit = 50) =>
  `${base(slug)}/applications?${new URLSearchParams({ status, limit: String(limit) })}`;

const QUERY_MAX_LENGTH = 100; // backend daha uzun aramayı reddeder

type MemberQuery = { q?: string; sort?: "name" | "newest"; limit?: number };
export const membersPath = (slug: string, { q = "", sort = "name", limit = 25 }: MemberQuery) =>
  `${base(slug)}/members?${new URLSearchParams({ q: q.trim().slice(0, QUERY_MAX_LENGTH), sort, limit: String(limit) })}`;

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
  api<ApplicationResponse>(`${base(slug)}/applications/${id}/${decision === "APPROVED" ? "approve" : "reject"}`, {
    method: "POST",
  });

/* İndirilen dosyalar için listenin tamamı */
export const loadAllMembers = async (slug: string) =>
  (await loadAll<Member>(`${base(slug)}/members`, (m) => m.id)).map(toMember);

export const loadAllApplications = async (slug: string) =>
  (
    await Promise.all(
      (["PENDING", "APPROVED", "REJECTED"] as const).map((status) =>
        loadAll<ApplicationResponse>(`${base(slug)}/applications?status=${status}`, (a) => a.id),
      ),
    )
  )
    .flat()
    .map(toApplication);
