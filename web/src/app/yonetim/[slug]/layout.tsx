import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ManageFrame } from "@/components/admin/frame";
import { managedCommunities } from "@/mocks/admin";

export function generateStaticParams() {
  return managedCommunities.map(({ slug }) => ({ slug }));
}

export default function CommunityAdminLayout({ params, children }: LayoutProps<"/yonetim/[slug]">) {
  return (
    <Suspense fallback={<div className="admin" />}>
      <OnlyManaged params={params}>{children}</OnlyManaged>
    </Suspense>
  );
}

/* Yönetmediği topluluk: backend de 404 döner, topluluğun var olduğu bile söylenmez. */
async function OnlyManaged({ params, children }: Pick<LayoutProps<"/yonetim/[slug]">, "params" | "children">) {
  const { slug } = await params;
  if (!managedCommunities.some((c) => c.slug === slug)) notFound();
  return <ManageFrame>{children}</ManageFrame>;
}
