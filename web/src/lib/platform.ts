import type { Permission, PlatformAdmin, PlatformCommunity } from "./admin-types";
import { api } from "./api";
import type { City } from "./cities";
import { categoryKeyOf, categoryOf } from "./communities";
import type { Page } from "./pages";

/* Platform yöneticisinin uçları (plan 7.10). Yetkiyi her istekte sunucu denetler. */

export type PlatformCommunityResponse = {
  id: string;
  name: string;
  slug: string;
  shortDescription: string;
  city: string;
  category: string;
  isActive: boolean;
  admins: { userId: string; fullName: string; permissions: PlatformAdmin["permissions"] }[];
};

const ROOT = "/platform/communities";
const base = (id: string) => `${ROOT}/${encodeURIComponent(id)}`;

export const toPlatformCommunity = ({ admins, city, category, ...c }: PlatformCommunityResponse): PlatformCommunity => ({
  ...c,
  city: city as City,
  category: categoryOf(category),
  admins: admins.map(({ userId, ...a }) => ({ id: userId, ...a })),
});

export type CommunityFilter = "all" | "active" | "passive";
export type StatusCounts = { active: number; passive: number };

const QUERY_MAX_LENGTH = 100; // backend daha uzun aramayı reddeder

/** Adres useList'in anahtarıdır: süzgeç değişince adres, adres değişince liste değişir. */
export const communitiesPath = ({ q, show, limit }: { q: string; show: CommunityFilter; limit: number }) =>
  `${ROOT}?${new URLSearchParams({
    q: q.trim().slice(0, QUERY_MAX_LENGTH),
    ...(show !== "all" && { isActive: String(show === "active") }),
    limit: String(limit),
  })}`;

type ListResponse = Page<PlatformCommunityResponse> & { meta: { statusCounts: StatusCounts } };

export async function loadCommunities(path: string, signal?: AbortSignal) {
  const { items, meta } = await api<ListResponse>(path, { signal });
  return { items: items.map(toPlatformCommunity), total: meta.total, counts: meta.statusCounts };
}

/* Tek topluluğu okuyan ve değiştiren uçların hepsi topluluğun son hâlini döner */
const one = async (path: string, options?: Parameters<typeof api>[1]) =>
  toPlatformCommunity(await api<PlatformCommunityResponse>(path, options));

export const loadCommunity = (id: string, signal?: AbortSignal) => one(base(id), { signal });

export type NewCommunityInput = Pick<PlatformCommunity, "name" | "slug" | "city" | "category" | "shortDescription"> & {
  adminEmail: string;
};
/** Topluluk ve ilk yöneticisi birlikte oluşur */
export const openCommunity = ({ category, ...input }: NewCommunityInput) =>
  one(ROOT, { method: "POST", body: { ...input, category: categoryKeyOf(category) } });

export type CommunityChanges = Partial<Pick<PlatformCommunity, "name" | "slug" | "isActive">>;
/** Yalnızca gönderilen alanlar değişir */
export const changeCommunity = (id: string, changes: CommunityChanges) =>
  one(base(id), { method: "PATCH", body: changes });

export const addAdmin = (id: string, email: string) => one(`${base(id)}/admins`, { method: "POST", body: { email } });

/** Kişi üye olarak kalır */
export const removeAdmin = (id: string, userId: string) => one(`${base(id)}/admins/${userId}`, { method: "DELETE" });

/** Son izni de alınan kişi üyeliğe döner */
export const revokePermission = (id: string, userId: string, permission: Permission) =>
  one(`${base(id)}/admins/${userId}/permissions/${permission}`, { method: "DELETE" });

/*
  Neyin geri alınamayacağı (plan 3.4, karar #21). Backend reddeder; arayüz düğmenin yerine nedenini yazar.
  Toplulukta her zaman yönetici atayabilen (ADMINS) biri kalmalıdır.
*/
const canManage = (a: PlatformAdmin) => a.permissions.some((p) => p.permission === "ADMINS");
const otherManager = (admins: PlatformAdmin[], admin: PlatformAdmin) =>
  admins.some((a) => a.id !== admin.id && canManage(a));

/** Boşsa yöneticiliği alınabilir */
export function removeBlock(admins: PlatformAdmin[], admin: PlatformAdmin): string {
  if (admins.length === 1) return "Tek yönetici, çıkarılamaz";
  return canManage(admin) && !otherManager(admins, admin) ? "Yönetici atayabilen tek kişi, çıkarılamaz" : "";
}

/** Boşsa izin geri alınabilir */
export function revokeBlock(admins: PlatformAdmin[], admin: PlatformAdmin, permission: Permission): string {
  const given = admin.permissions.find((p) => p.permission === permission);
  if (given?.source === "ADMIN") return "Topluluğun bir yöneticisi verdi, o geri alır";
  if (given?.source === "FORMER_ADMIN" && otherManager(admins, admin))
    return "Topluluğun yönetici atayabilen bir yöneticisi geri alır";
  return permission === "ADMINS" && !otherManager(admins, admin) ? "Yönetici atayabilen tek kişi" : "";
}
