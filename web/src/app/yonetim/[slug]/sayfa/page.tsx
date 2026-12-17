import { Guard } from "@/components/admin/frame";
import { CommunityPageForm } from "@/components/admin/community-page";

export const metadata = { title: "Topluluk sayfası" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

export default function Page() {
  return (
    <Guard needs="COMMUNITY">
      <CommunityPageForm />
    </Guard>
  );
}
