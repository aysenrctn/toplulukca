import { Guard } from "@/components/admin/frame";
import { CommunityPageForm, LiveCommunityPage } from "@/components/admin/community-page";
import { PREVIEW } from "@/config/preview";

export const metadata = { title: "Topluluk sayfası" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

export default function Page() {
  return (
    <Guard needs="COMMUNITY">
      {PREVIEW ? <CommunityPageForm /> : <LiveCommunityPage />}
    </Guard>
  );
}
