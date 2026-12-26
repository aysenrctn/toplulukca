import { notFound } from "next/navigation";
import { Requests } from "@/components/admin/platform";
import { COMMUNITY_REQUESTS } from "@/config/pilot";

export const metadata = { title: "Açılma talepleri" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

export default function Page() {
  if (!COMMUNITY_REQUESTS) notFound();
  return <Requests />;
}
