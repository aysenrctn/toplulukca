import { NotificationSettings } from "@/components/notification-settings";
import { currentUser } from "@/mocks/data";

export const metadata = { title: "Bildirim ayarları" };

/*
  Bildirim ayarları (plan 13, madde 14). Bildirim e-postalarının altındaki bağlantı bu adrese gelir;
  backend'in config/app-links.ts dosyasına aynı adres eklenmeli.
  Not: Buradaki e-posta adresi örnek veridir. API bağlanınca adres sunucu sayfasından prop olarak
  geçmeyecek, istemcide oturumdan (GET /me) okunacak; kişiye özel veri statik HTML'e girmesin.
*/
export default function NotificationSettingsPage() {
  return <NotificationSettings email={currentUser.email} />;
}
