import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ManageFrame } from "@/components/admin/frame";
import { LivePanel } from "@/components/admin/live";
import { CommunityScope } from "@/components/admin/store";
import { PREVIEW } from "@/config/preview";
import { managedCommunities } from "@/mocks/admin";

// Next en az bir örnek adres ister; diğer topluluklar ilk açılışta oluşur.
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
  if (!PREVIEW)
    return (
      <CommunityScope slug={slug}>
        <LivePanel>{children}</LivePanel>
      </CommunityScope>
    );
  if (!managedCommunities.some((c) => c.slug === slug)) notFound();
  return (
    <CommunityScope slug={slug}>
      <ManageFrame>{children}</ManageFrame>
    </CommunityScope>
  );
}
