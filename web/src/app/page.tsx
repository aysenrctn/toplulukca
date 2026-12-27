import { HomeView } from "@/components/home-view";
import { PerAccount } from "@/components/per-account";
import { sampleAgenda } from "@/mocks/viewer";

export default function HomePage() {
  return (
    <PerAccount>
      <HomeView {...sampleAgenda} />
    </PerAccount>
  );
}
