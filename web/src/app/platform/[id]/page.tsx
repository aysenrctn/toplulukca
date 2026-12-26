import { CommunityDetail, LiveCommunityDetail } from "@/components/admin/platform";
import { PREVIEW } from "@/config/preview";
import { platformCommunities } from "@/mocks/admin";

export const metadata = { title: "Topluluk ayrıntısı" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

// Next en az bir örnek adres ister; gerçek toplulukların sayfası istek anında açılır.
export const generateStaticParams = () => platformCommunities.map(({ id }) => ({ id }));

export default async function Page({ params }: PageProps<"/platform/[id]">) {
  const { id } = await params;
  return PREVIEW ? <CommunityDetail id={id} /> : <LiveCommunityDetail id={id} />;
}
