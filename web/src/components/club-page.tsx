"use client";

import { notFound } from "next/navigation";
import { useEffect, useState } from "react";
import { ClubSkeleton } from "./club-skeleton";
import { ClubView, type ClubActions } from "./club-view";
import { LoadError } from "./load-state";
import type { LastAdminBlock } from "@/lib/admin";
import { isApiError } from "@/lib/api-errors";
import { applicationBody } from "@/lib/applications";
import { applyToClub, leaveClub, loadClub, withdrawApplication } from "@/lib/communities";
import { dayOf } from "@/lib/format";
import type { Announcement, Club, Event } from "@/lib/types";
import { useLoad } from "@/lib/use-load";
import { TODAY } from "@/mocks/today";

/*
  Topluluk sayfası. Topluluğun bilgisi ve kişinin oradaki durumu tarayıcıda okunur (GET /communities/:slug);
  kişiye özel veri statik HTML'e girmez. Etkinlik ve duyurular KAN-37'de bağlanacak.
*/
export function LiveClubPage({ slug }: { slug: string }) {
  const { data: club, error, retry, reload, update } = useLoad(slug, loadClub);

  // Sayfa statik olduğu için topluluğun adı sekmeye veri gelince yazılır.
  const name = club?.name;
  useEffect(() => {
    if (name) document.title = `${name} · Toplulukça`;
  }, [name]);

  if (isApiError(error, "NOT_FOUND")) notFound();
  if (error)
    return (
      <main className="mx-auto max-w-2xl px-5 py-20">
        <LoadError title="Topluluk sayfası açılamadı" error={error} onRetry={retry} />
      </main>
    );
  if (!club) return <ClubSkeleton />;

  // İşlem yapıldı ama sayfa yeniden okunamadıysa en azından eski durum ekranda kalmasın.
  const refresh = () => reload().catch(() => update((c) => ({ ...c, membership: "none", appliedAt: undefined })));
  const actions: ClubActions = {
    apply: async (values) => {
      const viewer = await applyToClub(slug, applicationBody(club.questions, values));
      update((c) => ({ ...c, ...viewer }));
    },
    withdraw: async () => {
      await withdrawApplication(slug);
      await refresh();
    },
    leave: async () => {
      await leaveClub(slug);
      await refresh();
    },
    reload,
  };
  return <ClubView club={club} actions={actions} panel={`/yonetim/${slug}`} today={dayOf(new Date())} />;
}

/* Tasarım incelemesi (config/preview.ts): örnek veri, istek atılmaz, durum yalnızca bu sayfada değişir */
export function SampleClubPage({
  club: sample,
  lastAdmin,
  events,
  news,
}: {
  club: Club;
  lastAdmin: LastAdminBlock | null;
  events: Event[];
  news: Announcement[];
}) {
  const [club, setClub] = useState(sample);
  const pause = () => new Promise((r) => setTimeout(r, 600));
  const actions: ClubActions = {
    apply: async () => {
      await pause();
      setClub((c) => ({ ...c, membership: "pending", appliedAt: TODAY }));
    },
    withdraw: async () => setClub((c) => ({ ...c, membership: "none" })),
    leave: async () => setClub((c) => ({ ...c, membership: "none" })),
    reload: async () => club,
  };
  return (
    <ClubView
      club={club}
      actions={actions}
      // Örnek panel yalnızca örnek kişinin yönettiği topluluklarda var
      panel={sample.membership === "admin" ? `/yonetim/${sample.slug}` : "/yonetim"}
      today={TODAY}
      lastAdmin={lastAdmin}
      events={events}
      news={news}
      onPreview={(membership) => setClub((c) => ({ ...c, membership }))}
    />
  );
}
