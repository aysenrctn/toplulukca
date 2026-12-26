import { Guard } from "@/components/admin/frame";
import { LiveMembers, Members } from "@/components/admin/people";
import { PREVIEW } from "@/config/preview";
import { MEMBER_LIST } from "@/lib/admin";

export const metadata = { title: "Üyeler" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

export default function Page() {
  return (
    <Guard needs={MEMBER_LIST}>
      {PREVIEW ? <Members /> : <LiveMembers />}
    </Guard>
  );
}
