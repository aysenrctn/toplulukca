import { HomeView } from "@/components/home-view";
import { weekOf } from "@/lib/format";
import { TODAY, announcements, clubs, events } from "@/mocks/data";

export default function HomePage() {
  return <HomeView days={weekOf(TODAY)} events={events} clubs={clubs} announcements={announcements} />;
}
