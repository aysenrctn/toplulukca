import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { applicationsOfClub, clubs, getClub } from "@/mocks/data";

// Örnek veride yalnızca örnek kullanıcının yöneticisi olduğu kulüpler.
const managed = clubs.filter((c) => c.membership === "admin");

export function generateStaticParams() {
  return managed.map((c) => ({ slug: c.slug }));
}

export default async function AdminLayout({ params, children }: LayoutProps<"/yonetim/[slug]">) {
  const { slug } = await params;
  const club = getClub(slug);
  // Yönetici olunmayan kulüp: backend de 404 döner, kulübün var olduğu bile söylenmez.
  if (!club || club.membership !== "admin") notFound();

  return (
    <AdminShell club={club} applications={applicationsOfClub(slug)}>
      {children}
    </AdminShell>
  );
}
