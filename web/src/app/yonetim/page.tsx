import { redirect } from "next/navigation";
import { managedCommunities } from "@/mocks/admin";

/* Yönettiği ilk topluluk açılır; diğerlerine üstteki seçiciden geçilir */
export default function ManageHome() {
  redirect(`/yonetim/${managedCommunities[0].slug}`);
}
