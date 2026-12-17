import { Guard } from "@/components/admin/frame";
import { AnnouncementList } from "@/components/admin/announcements";

export const metadata = { title: "Duyurular" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

export default function Page() {
  return (
    <Guard needs="ANNOUNCEMENTS">
      <AnnouncementList />
    </Guard>
  );
}
