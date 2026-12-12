import { AgendaView } from "@/components/home-view";
import { weekOf } from "@/lib/format";
import { TODAY, announcements, clubs, events } from "@/mocks/data";
import { announcementsForViewer, eventsForViewer } from "@/mocks/viewer";

export const metadata = { title: "Bu hafta" };

export default function ThisWeekPage() {
  return <AgendaView days={weekOf(TODAY)} events={eventsForViewer(events)} clubs={clubs} announcements={announcementsForViewer(announcements)} />;
}
