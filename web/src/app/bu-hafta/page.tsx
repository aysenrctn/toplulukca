import { AgendaView } from "@/components/home-view";
import { weekOf } from "@/lib/format";
import { TODAY, announcements, clubs, events } from "@/mocks/data";

export const metadata = { title: "Bu hafta" };

export default function ThisWeekPage() {
  return <AgendaView days={weekOf(TODAY)} events={events} clubs={clubs} announcements={announcements} />;
}
