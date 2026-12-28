import { Guard } from "@/components/admin/frame";
import { AnnouncementEditor, LiveAnnouncementEditor } from "@/components/admin/announcements";
import { managedCommunities } from "@/mocks/admin";
import { PREVIEW } from "@/config/preview";

export const metadata = { title: "Duyuru" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

// Panelde yeni oluşturulan kayıtların kimliği derlemede bilinmez; onlar istek anında açılır.
export function generateStaticParams({ params }: { params: { slug: string } }) {
  const c = managedCommunities.find(({ slug }) => slug === params.slug);
  return c ? [{ id: "yeni" }, ...c.announcements.map(({ id }) => ({ id }))] : [];
}

export default async function Page({ params }: PageProps<"/yonetim/[slug]/duyurular/[id]">) {
  const { id } = await params;
  return (
    <Guard needs="ANNOUNCEMENTS">
      {PREVIEW ? <AnnouncementEditor id={id} /> : <LiveAnnouncementEditor id={id} />}
    </Guard>
  );
}
