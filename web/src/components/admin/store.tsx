"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type {
  AdminEvent,
  ManagedCommunity,
  OpeningRequest,
  PanelCommunity,
  PanelEvent,
  Permission,
  PlatformCommunity,
} from "@/lib/admin-types";
import { loadOverview, type OverviewResponse } from "@/lib/manage";
import { useLoad, type Load } from "@/lib/use-load";
import { TODAY } from "@/mocks/today";

/* Kişinin yönettiği topluluklar: gerçek panelde sunucudan (live.tsx), tasarım incelemesinde örnek veriden */
export const ManagedContext = createContext<PanelCommunity[]>([]);
export const useManaged = () => useContext(ManagedContext);

/* Kişinin kendi izinleri değişince panelin menüsü de değişsin diye listeyi yeniden okur (gerçek panel) */
export const ReloadManagedContext = createContext<() => Promise<unknown>>(async () => {});
export const useReloadManaged = () => useContext(ReloadManagedContext);

/*
  Örnek panelin durumu (config/preview.ts): işlemler yalnızca burada değişir, sayfa yenilenince başa döner.
  Gerçek panelde boştur; bağlanan bölüm kendi isteğini atar.
*/
type SampleState = {
  all: ManagedCommunity[];
  update: (slug: string, change: (c: ManagedCommunity) => Partial<ManagedCommunity>) => void;
};
const SampleContext = createContext<SampleState | null>(null);

export function SampleManageProvider({ initial, children }: { initial: ManagedCommunity[]; children: ReactNode }) {
  const [all, setAll] = useState(initial);
  const update: SampleState["update"] = (slug, change) =>
    setAll((list) => list.map((c) => (c.slug === slug ? { ...c, ...change(c) } : c)));
  return (
    <SampleContext value={{ all, update }}>
      <ManagedContext value={all}>{children}</ManagedContext>
    </SampleContext>
  );
}

/*
  Panelin topluluğu; /yonetim/[slug] düzeni adresten okuyup verir. Bileşenler useParams kullanmaz:
  Next ayrılınan sayfayı gizli tutar ve orada useParams yeni sayfanınkini döner, topluluk bulunamaz.
*/
const SlugContext = createContext<string | null>(null);
export const useSlug = () => useContext(SlugContext)!;

export function CommunityScope({ slug, children }: { slug: string; children: ReactNode }) {
  return <SlugContext value={slug}>{children}</SlugContext>;
}

/* Paneldeki topluluk. Veri her zaman adresin gösterdiği topluluğundur (US-11). */
export function usePanel() {
  const slug = useSlug();
  const community = useManaged().find((c) => c.slug === slug)!;
  return { community, base: `/yonetim/${slug}`, can: (p: Permission) => community.permissions.includes(p) };
}

/* Örnek panelde topluluğun bütün verisi; gerçek panelde kullanılmaz */
export function useCommunity() {
  const { all, update } = useContext(SampleContext)!;
  const panel = usePanel();
  const slug = panel.community.slug;
  return {
    ...panel,
    community: all.find((c) => c.slug === slug)!,
    update: (change: Parameters<typeof update>[1]) => update(slug, change),
  };
}

/* Örnek etkinliğin listede ve formda görünen hâli; örnek verinin bugünü TODAY'dir */
export const samplePanelEvent = ({ registrations, ...e }: AdminEvent): PanelEvent => ({
  ...e,
  registered: registrations.length,
  phase: e.date < TODAY ? "PAST" : e.date === TODAY ? "TODAY" : "UPCOMING",
});

/* Panel özeti (GET /manage/:slug/overview): menüdeki bekleyen sayısı ve Özet sayfası aynı yanıtı kullanır */
const OverviewContext = createContext<Load<OverviewResponse> | null>(null);
export const useOverview = () => useContext(OverviewContext)!;

export function OverviewProvider({ children }: { children: (pending: number | undefined) => ReactNode }) {
  const slug = useSlug();
  const sample = useContext(SampleContext)?.all.find((c) => c.slug === slug);
  const overview = useLoad(sample ? null : slug, loadOverview);
  const pending = sample
    ? sample.applications.filter((a) => a.status === "PENDING").length
    : overview.data?.applications?.pendingCount;
  return <OverviewContext value={overview}>{children(pending)}</OverviewContext>;
}

/* Örnek platform paneli; gerçek panelde kullanılmaz (platform.tsx, Live…) */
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
