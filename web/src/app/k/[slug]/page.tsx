import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LiveClubPage, SampleClubPage } from "@/components/club-page";
import { PerAccount } from "@/components/per-account";
import { RequestTimeInfo } from "@/components/request-time";
import { PREVIEW } from "@/config/preview";
import { lastAdminBlock } from "@/lib/admin";
import { loadCommunityInfo } from "@/lib/page-info";
import { managedCommunities } from "@/mocks/admin";
import { announcements, clubs, eventsOfClub, getClub } from "@/mocks/data";
import { announcementsForViewer, listedForViewer } from "@/mocks/viewer";

// Next en az bir örnek adres ister; diğer topluluklar ilk açılışta oluşur.
export function generateStaticParams() {
  return clubs.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/k/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  if (PREVIEW) return { title: getClub(slug)?.name || "Topluluk" };
  // Derlemede değil istek anında okunur: bağlantı paylaşıldığında ad ve tarih güncel olur.
  await connection();
  return loadCommunityInfo(slug);
}

export default async function ClubPage({ params }: PageProps<"/k/[slug]">) {
  const { slug } = await params;
  if (!PREVIEW)
    return (
      <PerAccount>
        <LiveClubPage slug={slug} />
        <RequestTimeInfo />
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
