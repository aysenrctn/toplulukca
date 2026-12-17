import { NewCommunity } from "@/components/admin/platform";

export const metadata = { title: "Topluluk aç" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

export default function Page() {
  return <NewCommunity />;
}
