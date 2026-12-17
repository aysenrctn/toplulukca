import { ManageProvider } from "@/components/admin/store";
import { managedCommunities } from "@/mocks/admin";

// API gelince GET /me/managed-communities: yalnızca oturumdaki kişinin yönettiği topluluklar, izinleriyle.
// Kişiye özel olduğu için o zaman statik üretilmemeli.
export default function ManageLayout({ children }: LayoutProps<"/yonetim">) {
  return <ManageProvider initial={managedCommunities}>{children}</ManageProvider>;
}
