import { Guard } from "@/components/admin/frame";
import { Registrations } from "@/components/admin/events";
import { managedCommunities } from "@/mocks/admin";

export const metadata = { title: "Kayıtlar ve yoklama" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

// Panelde yeni oluşturulan kayıtların kimliği derlemede bilinmez; onlar istek anında açılır.
export function generateStaticParams({ params }: { params: { slug: string } }) {
  const c = managedCommunities.find(({ slug }) => slug === params.slug);
  return c ? c.events.map(({ id }) => ({ id })) : [];
}

export default async function Page({ params }: PageProps<"/yonetim/[slug]/etkinlikler/[id]/kayitlar">) {
  const { id } = await params;
  return (
    <Guard needs="EVENTS">
      <Registrations id={id} />
    </Guard>
  );
}
