"use client";

import { useParams } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";
import type { ManagedCommunity, OpeningRequest, Permission, PlatformCommunity } from "@/lib/admin-types";

/*
  Panellerin durumu. Örnek: işlemler yalnızca burada değişir, sayfa yenilenince başa döner (çerçevede yazar).
  API bağlanınca her işlem kendi isteğini atacak, bu dosya kalkacak.
*/
type ManageState = {
  all: ManagedCommunity[];
  update: (slug: string, change: (c: ManagedCommunity) => Partial<ManagedCommunity>) => void;
};
const ManageContext = createContext<ManageState | null>(null);

export function ManageProvider({ initial, children }: { initial: ManagedCommunity[]; children: ReactNode }) {
  const [all, setAll] = useState(initial);
  const update: ManageState["update"] = (slug, change) =>
    setAll((list) => list.map((c) => (c.slug === slug ? { ...c, ...change(c) } : c)));
  return <ManageContext value={{ all, update }}>{children}</ManageContext>;
}

export function useManaged() {
  return useContext(ManageContext)!.all;
}

/* Adresteki topluluk. Veri her zaman adresin gösterdiği topluluğundur (US-11). */
export function useCommunity() {
  const { all, update } = useContext(ManageContext)!;
  const { slug } = useParams<{ slug: string }>();
  const community = all.find((c) => c.slug === slug)!;
  return {
    community,
    base: `/yonetim/${slug}`,
    can: (p: Permission) => community.permissions.includes(p),
    update: (change: Parameters<typeof update>[1]) => update(slug, change),
  };
}

type PlatformState = {
  communities: PlatformCommunity[];
  setCommunities: React.Dispatch<React.SetStateAction<PlatformCommunity[]>>;
  requests: OpeningRequest[];
  setRequests: React.Dispatch<React.SetStateAction<OpeningRequest[]>>;
};
const PlatformContext = createContext<PlatformState | null>(null);

export function PlatformProvider({
  communities: c,
  requests: r,
  children,
}: {
  communities: PlatformCommunity[];
  requests: OpeningRequest[];
  children: ReactNode;
}) {
  const [communities, setCommunities] = useState(c);
  const [requests, setRequests] = useState(r);
  return <PlatformContext value={{ communities, setCommunities, requests, setRequests }}>{children}</PlatformContext>;
}

export const usePlatform = () => useContext(PlatformContext)!;

let counter = 0;
/* Örnek kimlik; API gelince sunucu verir */
export const newId = () => `yeni-${++counter}`;
