import { notFound } from "next/navigation";
import { QuestionsEditor } from "@/components/questions-editor";
import { getClub } from "@/mocks/data";

export const metadata = { title: "Başvuru soruları" };

export default async function QuestionsPage({ params }: PageProps<"/yonetim/[slug]/basvuru-sorulari">) {
  const { slug } = await params;
  const club = getClub(slug);
  if (!club) notFound();
  return <QuestionsEditor club={club} />;
}
