import { ClubBoard } from "@/components/club-board";
import { weekOf } from "@/lib/format";
import { TODAY, clubs, events } from "@/mocks/data";

export const metadata = { title: "Kulüpler" };

export default function ClubsPage() {
  const days = weekOf(TODAY);
  return <ClubBoard clubs={clubs} weekEvents={events.filter((e) => days.includes(e.date))} />;
}
