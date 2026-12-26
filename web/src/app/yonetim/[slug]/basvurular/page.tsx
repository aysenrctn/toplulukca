import { Guard } from "@/components/admin/frame";
import { Applications, LiveApplications } from "@/components/admin/people";
import { PREVIEW } from "@/config/preview";

export const metadata = { title: "Başvurular" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

export default function Page() {
  return (
    <Guard needs="MEMBERS">
      {PREVIEW ? <Applications /> : <LiveApplications />}
    </Guard>
  );
}
