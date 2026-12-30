import { notFound } from "next/navigation";
import { TermsOfUse } from "@/components/terms-of-use";
import { TERMS_VISIBLE } from "@/config/terms";

export const metadata = { title: "Kullanım koşulları" };

export default function TermsPage() {
  if (!TERMS_VISIBLE) notFound();
  return <TermsOfUse />;
}
