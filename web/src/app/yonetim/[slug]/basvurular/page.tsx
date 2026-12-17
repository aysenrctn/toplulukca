import { Guard } from "@/components/admin/frame";
import { Applications } from "@/components/admin/people";

export const metadata = { title: "Başvurular" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

export default function Page() {
  return (
    <Guard needs="MEMBERS">
      <Applications />
    </Guard>
  );
}
