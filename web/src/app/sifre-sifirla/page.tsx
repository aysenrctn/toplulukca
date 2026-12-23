import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Şifreni sıfırla", referrer: "no-referrer" };

/*
  E-postadaki bağlantı /sifre-sifirla?token=... adresine gelir (backend config/app-links.ts).
  token varsa yeni şifre formu, yoksa bağlantı isteme formu gösterilir.
  Plan 7.13: token okunduktan hemen sonra adres çubuğundan silinir (AuthForm),
  Referrer-Policy: no-referrer gönderilir (next.config.ts), sayfada dış kaynak yoktur.
*/
export default function ResetPasswordPage({ searchParams }: PageProps<"/sifre-sifirla">) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <ResetForm searchParams={searchParams} />
    </Suspense>
  );
}

async function ResetForm({ searchParams }: Pick<PageProps<"/sifre-sifirla">, "searchParams">) {
  const { token } = await searchParams;
  return typeof token === "string" && token ? <AuthForm key={token} mode="newPassword" token={token} /> : <AuthForm key="reset" mode="reset" />;
}

function FormSkeleton() {
  return (
    <AuthShell>
      <div role="status" aria-label="Sayfa yükleniyor">
        <Skeleton className="h-9 w-3/5" />
        <Skeleton className="mt-3 h-4 w-full" />
        <Skeleton className="mt-8 h-12 w-full" />
        <Skeleton className="mt-5 h-12 w-full rounded-full" />
      </div>
    </AuthShell>
  );
}
