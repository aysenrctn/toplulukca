import { AccountView } from "@/components/account-view";
import { clubs, events } from "@/mocks/data";
import { eventsForViewer } from "@/mocks/viewer";

export const metadata = { title: "Hesabım" };

/*
  Hesabım (US-01, US-04, US-08). Sayfaya yalnızca kişinin kendi kayıtları ve üyelikleri gider.
  Ad ve e-posta oturumdan gelir. Not: Kayıtlar ve üyelikler örnek veridir. API bağlanınca veri sunucu sayfasından prop olarak geçmeyecek,
  istemcide oturumla okunacak (GET /me/memberships, /me/registrations); kişiye özel veri statik HTML'e girmesin.
  API bağlanınca ayrıca: pasif topluluk (isActive: false) bağlantı olmaz, sayfası 404 verir; daha önce reddedilmiş kişi
  yeni başvurusunu geri çekince satır kalkmaz, REJECTED durumuna döner (plan 7.5).
*/
export default function AccountPage() {
  const registrations = eventsForViewer(events)
    .filter((e) => e.registration === "registered")
    .map(({ slug, title, date, start, end, place, cancelled, registrationDeadline, club }) => {
      const { short, initials, tint } = clubs.find((c) => c.slug === club)!;
      return { slug, title, date, start, end, place, cancelled, registrationDeadline, club: { short, initials, tint } };
    });
  const memberships = clubs
    .filter((c) => c.membership !== "none")
    .map(({ slug, short, initials, tint, membership, appliedAt }) => ({ slug, short, initials, tint, membership, appliedAt }));
  return <AccountView registrations={registrations} memberships={memberships} />;
}
