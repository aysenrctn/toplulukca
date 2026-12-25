import { redirect } from "next/navigation";
import { FirstManaged } from "@/components/admin/live";
import { PREVIEW } from "@/config/preview";
import { managedCommunities } from "@/mocks/admin";

// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

/* Yönettiği ilk topluluk açılır; diğerlerine üstteki seçiciden geçilir */
export default function ManageHome() {
  if (!PREVIEW) return <FirstManaged />;
  redirect(`/yonetim/${managedCommunities[0].slug}`);
}
