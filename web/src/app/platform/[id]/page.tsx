import { CommunityDetail } from "@/components/admin/platform";
import { platformCommunities } from "@/mocks/admin";

export const metadata = { title: "Topluluk ayrıntısı" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

// Panelde yeni açılan kayıtların kimliği derlemede bilinmez; onlar istek anında açılır.
export const generateStaticParams = () => platformCommunities.map(({ id }) => ({ id }));

export default async function Page({ params }: PageProps<"/platform/[id]">) {
  const { id } = await params;
  return <CommunityDetail id={id} />;
}
