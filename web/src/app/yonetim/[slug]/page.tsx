import { Overview } from "@/components/admin/overview";

export const metadata = { title: "Yönetim" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

export default function Page() {
  return <Overview />;
}
