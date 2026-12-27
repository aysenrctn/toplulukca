import { notFound } from "next/navigation";
import { LiveClubPage, SampleClubPage } from "@/components/club-page";
import { PerAccount } from "@/components/per-account";
import { PREVIEW } from "@/config/preview";
import { lastAdminBlock } from "@/lib/admin";
import { managedCommunities } from "@/mocks/admin";
import { announcements, clubs, eventsOfClub, getClub } from "@/mocks/data";
import { announcementsForViewer, listedForViewer } from "@/mocks/viewer";

// Next en az bir örnek adres ister; diğer topluluklar ilk açılışta oluşur.
export function generateStaticParams() {
  return clubs.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/k/[slug]">) {
  const { slug } = await params;
  return { title: (PREVIEW && getClub(slug)?.name) || "Topluluk" };
}

export default async function ClubPage({ params }: PageProps<"/k/[slug]">) {
  const { slug } = await params;
  if (!PREVIEW)
    return (
      <PerAccount>
        <LiveClubPage slug={slug} />
      </PerAccount>
    );

  const club = getClub(slug);
  if (!club) notFound();
  // Son yönetici kuralı (plan 3.4). Örnek: yönetim verisi olmayan toplulukta "Yönetici" önizlemesi tek yönetici sayılır.
  const managed = managedCommunities.find((c) => c.slug === slug);
  return (
    <SampleClubPage
      club={club}
      lastAdmin={managed ? lastAdminBlock(managed.admins, managed.me) : "LAST_ADMIN_CANNOT_LEAVE"}
      events={listedForViewer(eventsOfClub(slug))}
      news={announcementsForViewer(announcements.filter((a) => a.club === slug))}
    />
  );
}
