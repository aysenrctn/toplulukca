import { ClubBoard } from "@/components/club-board";
import { weekOf } from "@/lib/format";
import { TODAY, clubs, events } from "@/mocks/data";
import { eventsForViewer } from "@/mocks/viewer";

export const metadata = { title: "Kulüpler" };

export default function ClubsPage() {
  return <ClubBoard clubs={clubs} events={eventsForViewer(events)} days={weekOf(TODAY)} />;
}
