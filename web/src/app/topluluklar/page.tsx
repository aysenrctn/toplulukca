import { Suspense } from "react";
import { ClubBoard, SearchedClubBoard } from "@/components/club-board";
import { PerAccount } from "@/components/per-account";
import { sampleAgenda } from "@/mocks/viewer";

export const metadata = { title: "Topluluklar" };

export default function ClubsPage() {
  const { clubs, events } = sampleAgenda;
  return (
    <PerAccount>
      <Suspense fallback={<ClubBoard clubs={clubs} events={events} />}>
        <SearchedClubBoard clubs={clubs} events={events} />
      </Suspense>
    </PerAccount>
  );
}
