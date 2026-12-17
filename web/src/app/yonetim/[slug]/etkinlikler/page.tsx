import { Guard } from "@/components/admin/frame";
import { EventList } from "@/components/admin/events";

export const metadata = { title: "Etkinlikleri yönet" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

export default function Page() {
  return (
    <Guard needs="EVENTS">
      <EventList />
    </Guard>
  );
}
