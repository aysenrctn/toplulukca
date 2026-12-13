import { ClubBoard } from "@/components/club-board";
import { weekOf } from "@/lib/format";
import { TODAY, clubs, events } from "@/mocks/data";
import { eventsForViewer } from "@/mocks/viewer";

export const metadata = { title: "Kulüpler" };

export default function ClubsPage() {
  const days = weekOf(TODAY);
  return <ClubBoard clubs={clubs} weekEvents={eventsForViewer(events).filter((e) => days.includes(e.date))} />;
}
