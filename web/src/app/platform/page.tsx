import { CommunityList, LiveCommunityList } from "@/components/admin/platform";
import { PREVIEW } from "@/config/preview";

export const metadata = { title: "Platform yönetimi" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

export default function Page() {
  return PREVIEW ? <CommunityList /> : <LiveCommunityList />;
}
