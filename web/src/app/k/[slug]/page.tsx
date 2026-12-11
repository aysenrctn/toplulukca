import { notFound } from "next/navigation";
import { ClubView } from "@/components/club-view";
import { announcements, clubs, eventsOfClub, getClub } from "@/mocks/data";

export function generateStaticParams() {
  return clubs.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/k/[slug]">) {
  const { slug } = await params;
  return { title: getClub(slug)?.name ?? "Kulüp" };
}

export default async function ClubPage({ params }: PageProps<"/k/[slug]">) {
  const { slug } = await params;
  const club = getClub(slug);
  if (!club) notFound();

  return (
    <ClubView
      club={club}
      events={eventsOfClub(slug).sort((a, b) => a.date.localeCompare(b.date))}
      news={announcements.filter((a) => a.club === slug)}
    />
  );
}
