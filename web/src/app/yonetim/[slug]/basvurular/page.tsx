import { notFound } from "next/navigation";
import { ApplicationsInbox } from "@/components/applications-inbox";
import { getClub } from "@/mocks/data";

export const metadata = { title: "Başvurular" };

export default async function ApplicationsPage({ params }: PageProps<"/yonetim/[slug]/basvurular">) {
  const { slug } = await params;
  const club = getClub(slug);
  if (!club) notFound();
  return <ApplicationsInbox club={club} />;
}
