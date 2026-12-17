import { Guard } from "@/components/admin/frame";
import { Members } from "@/components/admin/people";

export const metadata = { title: "Üyeler" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

export default function Page() {
  return (
    <Guard needs="MEMBERS">
      <Members />
    </Guard>
  );
}
