import { NotConnected } from "@/components/admin/frame";
import { Admins } from "@/components/admin/admins";
import { PREVIEW } from "@/config/preview";

export const metadata = { title: "Yöneticiler" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

export default function Page() {
  return PREVIEW ? <Admins /> : <NotConnected title="Yöneticiler" />;
}
