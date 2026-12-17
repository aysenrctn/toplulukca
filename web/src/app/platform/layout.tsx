import { Suspense } from "react";
import { PlatformFrame } from "@/components/admin/frame";
import { PlatformProvider } from "@/components/admin/store";
import { openingRequests, platformCommunities } from "@/mocks/admin";

// API gelince yalnızca is_platform_admin olan kullanıcıya açılır.
export default function PlatformLayout({ children }: LayoutProps<"/platform">) {
  return (
    <PlatformProvider communities={platformCommunities} requests={openingRequests}>
      {/* Çerçeve adresi okur; kimliği derlemede bilinmeyen ayrıntı sayfasında tarayıcıda çizilir */}
      <Suspense>
        <PlatformFrame>{children}</PlatformFrame>
      </Suspense>
    </PlatformProvider>
  );
}
