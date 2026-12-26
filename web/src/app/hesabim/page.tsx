import { AccountView } from "@/components/account-view";
import { PREVIEW } from "@/config/preview";
import { eventPhase, splitByDate } from "@/lib/events";
import { TODAY, clubs, events } from "@/mocks/data";
import { eventsForViewer } from "@/mocks/viewer";

export const metadata = { title: "Hesabım" };

/*
  Hesabım (US-01, US-04, US-08). Ad ve e-posta oturumdan, başvurular ve üyelikler GET /me/memberships yanıtından,
  etkinlik kayıtları GET /me/registrations yanıtından. Hepsi istemcide okunur, statik HTML'e girmez.
  Örnek veri yalnızca tasarım incelemesinde kullanılır.
*/
export default function AccountPage() {
  if (!PREVIEW) return <AccountView />;
  const registrations = eventsForViewer(events)
    .filter((e) => e.registration === "registered")
    .map((e) => {
      const { slug, title, date, start, end, place, cancelled } = e;
      const { short } = clubs.find((c) => c.slug === e.club)!;
      return { slug, title, date, start, end, place, cancelled, closed: eventPhase(e, TODAY) === "closed", club: { short } };
    });
  const memberships = clubs
    .filter((c) => c.membership !== "none")
    .map(({ slug, short, initials, tint, membership, appliedAt }) => ({ slug, short, initials, tint, membership, appliedAt }));
  return <AccountView sample={{ registrations: splitByDate(registrations, TODAY), memberships }} />;
}
