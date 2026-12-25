import { LiveManageProvider } from "@/components/admin/live";
import { SampleManageProvider } from "@/components/admin/store";
import { PREVIEW } from "@/config/preview";
import { managedCommunities } from "@/mocks/admin";

// Topluluklar tarayıcıda oturumla okunur (GET /me/managed-communities); örnek veri yalnızca tasarım incelemesinde gider.
export default function ManageLayout({ children }: LayoutProps<"/yonetim">) {
  if (!PREVIEW) return <LiveManageProvider>{children}</LiveManageProvider>;
  return <SampleManageProvider initial={managedCommunities}>{children}</SampleManageProvider>;
}
