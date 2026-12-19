import { notFound } from "next/navigation";
import { ClubView } from "@/components/club-view";
import { lastAdminBlock } from "@/lib/admin";
import { managedCommunities } from "@/mocks/admin";
import { announcements, clubs, eventsOfClub, getClub } from "@/mocks/data";
import { announcementsForViewer, eventsForViewer } from "@/mocks/viewer";

export function generateStaticParams() {
  return clubs.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/k/[slug]">) {
  const { slug } = await params;
  return { title: getClub(slug)?.name ?? "Topluluk" };
}

export default async function ClubPage({ params }: PageProps<"/k/[slug]">) {
  const { slug } = await params;
  const club = getClub(slug);
  if (!club) notFound();
  // Son yönetici kuralı (plan 3.4). Örnek: yönetim verisi olmayan toplulukta "Yönetici" önizlemesi tek yönetici sayılır.
  // API gelince yönetici listesi (GET /manage/:slug/admins) istemcide okunur; kişiye özel veri statik HTML'e girmez.
  const managed = managedCommunities.find((c) => c.slug === slug);
  const lastAdmin = managed ? lastAdminBlock(managed.admins, managed.me) : "LAST_ADMIN_CANNOT_LEAVE";

  return (
    <ClubView
      club={club}
      lastAdmin={lastAdmin}
      events={eventsForViewer(eventsOfClub(slug)).sort((a, b) => a.date.localeCompare(b.date))}
      news={announcementsForViewer(announcements.filter((a) => a.club === slug))}
    />
  );
}
