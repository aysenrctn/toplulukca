import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { CheckInbox, VerifyEmail } from "@/components/email-verification";
import { Skeleton } from "@/components/ui";
import { RETURN_PARAM, safeReturnPath } from "@/lib/return-path";

export const metadata: Metadata = { title: "E-postanı doğrula", referrer: "no-referrer" };

/*
  E-postadaki bağlantı /eposta-dogrula?token=... adresine gelir (backend config/app-links.ts, karar #18).
  token varsa doğrulama ekranı, yoksa kayıttan sonra gösterilen "gelen kutuna bak" ekranı açılır.
  Plan 7.13: token okunduktan hemen sonra adres çubuğundan silinir (VerifyEmail),
  Referrer-Policy: no-referrer gönderilir (next.config.ts), sayfada dış kaynak yoktur.
  E-posta adresi istemcide oturumdan okunur; kişiye özel veri statik HTML'e girmez.
*/
export default function VerifyEmailPage({ searchParams }: PageProps<"/eposta-dogrula">) {
  return (
    <AuthShell>
      <Suspense fallback={<VerifySkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/eposta-dogrula">, "searchParams">) {
  const { token, [RETURN_PARAM]: from } = await searchParams;
  return typeof token === "string" && token ? <VerifyEmail key={token} token={token} /> : <CheckInbox returnTo={safeReturnPath(from)} />;
}

function VerifySkeleton() {
  return (
    <div role="status" aria-label="Sayfa yükleniyor">
      <Skeleton className="size-14 rounded-2xl" />
      <Skeleton className="mt-6 h-9 w-3/5" />
      <Skeleton className="mt-3 h-4 w-full" />
      <Skeleton className="mt-2 h-4 w-4/5" />
      <Skeleton className="mt-8 h-12 w-full rounded-full" />
    </div>
  );
}
