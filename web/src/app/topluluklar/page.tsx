import { Suspense } from "react";
import { ClubBoard, SearchedClubBoard } from "@/components/club-board";
import { weekOf } from "@/lib/format";
import { TODAY, clubs, events } from "@/mocks/data";
import { eventsForViewer } from "@/mocks/viewer";

export const metadata = { title: "Topluluklar" };

export default function ClubsPage() {
  const props = { clubs, events: eventsForViewer(events), days: weekOf(TODAY) };
  return (
    <Suspense fallback={<ClubBoard {...props} />}>
      <SearchedClubBoard {...props} />
    </Suspense>
  );
}
