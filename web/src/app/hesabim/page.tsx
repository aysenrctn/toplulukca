import { AccountView } from "@/components/account-view";
import { PREVIEW } from "@/config/preview";
import { clubs, events } from "@/mocks/data";
import { eventsForViewer } from "@/mocks/viewer";

export const metadata = { title: "Hesabım" };

/*
  Hesabım (US-01, US-04, US-08). Ad ve e-posta oturumdan, başvurular ve üyelikler GET /me/memberships yanıtından gelir.
  Etkinlik kayıtları henüz bağlı değil (KAN-37, GET /me/registrations): onlar da istemcide okunmalı, statik HTML'e girmemeli.
  Örnek veri yalnızca tasarım incelemesinde kullanılır.
*/
export default function AccountPage() {
  if (!PREVIEW) return <AccountView />;
  const registrations = eventsForViewer(events)
    .filter((e) => e.registration === "registered")
    .map(({ slug, title, date, start, end, place, cancelled, registrationDeadline, club }) => {
      const { short, initials, tint } = clubs.find((c) => c.slug === club)!;
      return { slug, title, date, start, end, place, cancelled, registrationDeadline, club: { short, initials, tint } };
    });
  const memberships = clubs
    .filter((c) => c.membership !== "none")
    .map(({ slug, short, initials, tint, membership, appliedAt }) => ({ slug, short, initials, tint, membership, appliedAt }));
  return <AccountView sample={{ registrations, memberships }} />;
}
