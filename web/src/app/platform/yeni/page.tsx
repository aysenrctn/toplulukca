import { LiveNewCommunity, NewCommunity } from "@/components/admin/platform";
import { PREVIEW } from "@/config/preview";

export const metadata = { title: "Topluluk aç" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

export default function Page() {
  return PREVIEW ? <NewCommunity /> : <LiveNewCommunity />;
}
