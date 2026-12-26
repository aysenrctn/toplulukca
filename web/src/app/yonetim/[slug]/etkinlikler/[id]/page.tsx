import { Guard, NotConnected } from "@/components/admin/frame";
import { EventEditor } from "@/components/admin/events";
import { managedCommunities } from "@/mocks/admin";
import { PREVIEW } from "@/config/preview";

export const metadata = { title: "Etkinlik" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

// Panelde yeni oluşturulan kayıtların kimliği derlemede bilinmez; onlar istek anında açılır.
export function generateStaticParams({ params }: { params: { slug: string } }) {
  const c = managedCommunities.find(({ slug }) => slug === params.slug);
  return c ? [{ id: "yeni" }, ...c.events.map(({ id }) => ({ id }))] : [];
}

export default async function Page({ params }: PageProps<"/yonetim/[slug]/etkinlikler/[id]">) {
  const { id } = await params;
  return (
    <Guard needs="EVENTS">
      {PREVIEW ? <EventEditor id={id} /> : <NotConnected title="Etkinlik" />}
    </Guard>
  );
}
