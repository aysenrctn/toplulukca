import { Documents, LiveDocuments } from "@/components/admin/documents";
import { Guard } from "@/components/admin/frame";
import { PREVIEW } from "@/config/preview";

export const metadata = { title: "Belgeler" };
// Giriş yapılmadan içerik çizilmez; Next bunun için geçiş denetimi yapmasın.
export const instant = false;

export default function Page() {
  return (
    <Guard needs={["MEMBERS", "EVENTS"]}>
      {PREVIEW ? <Documents /> : <LiveDocuments />}
    </Guard>
  );
}
