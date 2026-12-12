import { HomeView } from "@/components/home-view";
import { weekOf } from "@/lib/format";
import { TODAY, announcements, clubs, events } from "@/mocks/data";
import { announcementsForViewer, eventsForViewer } from "@/mocks/viewer";

export default function HomePage() {
  return <HomeView days={weekOf(TODAY)} events={eventsForViewer(events)} clubs={clubs} announcements={announcementsForViewer(announcements)} />;
}
