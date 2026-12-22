import { AccountView } from "@/components/account-view";
import { clubs, currentUser, events } from "@/mocks/data";
import { eventsForViewer } from "@/mocks/viewer";

export const metadata = { title: "Hesabım" };

/*
  Hesabım (US-01, US-04, US-08). Sayfaya yalnızca kişinin kendi kayıtları ve üyelikleri gider.
  Not: Buradaki kişi örnek veridir. API bağlanınca veri sunucu sayfasından prop olarak geçmeyecek,
  istemcide oturumla okunacak (GET /me, /me/memberships, /me/registrations); kişiye özel veri statik HTML'e girmesin.
*/
export default function AccountPage() {
  const registrations = eventsForViewer(events)
    .filter((e) => e.registration === "registered")
    .map(({ slug, title, date, start, end, place, cancelled, club }) => {
      const { short, initials, tint } = clubs.find((c) => c.slug === club)!;
      return { slug, title, date, start, end, place, cancelled, club: { short, initials, tint } };
    });
  const memberships = clubs
    .filter((c) => c.membership !== "none")
    .map(({ slug, short, initials, tint, membership, appliedAt }) => ({ slug, short, initials, tint, membership, appliedAt }));
  return <AccountView user={currentUser} registrations={registrations} memberships={memberships} />;
}
