import { Guard, NotConnected } from "@/components/admin/frame";
import { AnnouncementList } from "@/components/admin/announcements";
import { PREVIEW } from "@/config/preview";

export const metadata = { title: "Duyurular" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

export default function Page() {
  return (
    <Guard needs="ANNOUNCEMENTS">
      {PREVIEW ? <AnnouncementList /> : <NotConnected title="Duyurular" />}
    </Guard>
  );
}
