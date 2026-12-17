import { Admins } from "@/components/admin/admins";

export const metadata = { title: "Yöneticiler" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

export default function Page() {
  return <Admins />;
}
