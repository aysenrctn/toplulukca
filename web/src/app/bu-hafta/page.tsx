import { AgendaView } from "@/components/home-view";
import { PerAccount } from "@/components/per-account";
import { sampleAgenda } from "@/mocks/viewer";

export const metadata = { title: "Bu hafta" };

export default function ThisWeekPage() {
  return (
    <PerAccount>
      <AgendaView {...sampleAgenda} />
    </PerAccount>
  );
}
