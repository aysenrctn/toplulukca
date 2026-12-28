import { notFound } from "next/navigation";
import { PrivacyNotice } from "@/components/privacy-notice";
import { PRIVACY_VISIBLE } from "@/config/privacy";

export const metadata = { title: "Gizlilik ve KVKK" };

export default function PrivacyPage() {
  if (!PRIVACY_VISIBLE) notFound();
  return <PrivacyNotice />;
}
