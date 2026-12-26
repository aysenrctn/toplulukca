import { Suspense } from "react";
import { PlatformFrame, SamplePlatformFrame } from "@/components/admin/frame";
import { PlatformProvider } from "@/components/admin/store";
import { COMMUNITY_REQUESTS } from "@/config/pilot";
import { PREVIEW } from "@/config/preview";
import { openingRequests, platformCommunities } from "@/mocks/admin";

// Yalnızca platform yöneticisine açılır. Veri tarayıcıda oturumla okunur; örnek veri yalnızca tasarım incelemesinde gider.
export default function PlatformLayout({ children }: LayoutProps<"/platform">) {
  // Çerçeve adresi okur; kimliği derlemede bilinmeyen ayrıntı sayfasında tarayıcıda çizilir
  if (!PREVIEW)
    return (
      <Suspense>
        <PlatformFrame>{children}</PlatformFrame>
      </Suspense>
    );
  return (
    <PlatformProvider communities={platformCommunities} requests={COMMUNITY_REQUESTS ? openingRequests : []}>
      <Suspense>
        <SamplePlatformFrame>{children}</SamplePlatformFrame>
      </Suspense>
    </PlatformProvider>
  );
}
