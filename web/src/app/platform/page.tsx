import { CommunityList } from "@/components/admin/platform";

export const metadata = { title: "Platform yönetimi" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

export default function Page() {
  return <CommunityList />;
}
