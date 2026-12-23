import { NotificationSettings } from "@/components/notification-settings";

export const metadata = { title: "Bildirim ayarları" };

/*
  Bildirim ayarları (plan 13, madde 14). Bildirim e-postalarının altındaki bağlantı bu adrese gelir;
  backend'in config/app-links.ts dosyasına aynı adres eklenmeli.
  E-posta adresi istemcide oturumdan okunur; kişiye özel veri statik HTML'e girmez.
*/
export default function NotificationSettingsPage() {
  return <NotificationSettings />;
}
