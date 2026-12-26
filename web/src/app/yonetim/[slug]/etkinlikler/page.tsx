import { Guard } from "@/components/admin/frame";
import { EventList, LiveEventList } from "@/components/admin/events";
import { PREVIEW } from "@/config/preview";

export const metadata = { title: "Etkinlikleri yönet" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

export default function Page() {
  return (
    <Guard needs="EVENTS">
      {PREVIEW ? <EventList /> : <LiveEventList />}
    </Guard>
  );
}
