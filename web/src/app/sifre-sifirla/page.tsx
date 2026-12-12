import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { Skeleton } from "@/components/ui";

export const metadata = { title: "Şifreni sıfırla" };

/*
  E-postadaki bağlantı /sifre-sifirla?token=... adresine gelir (backend config/app-links.ts).
  token varsa yeni şifre formu, yoksa bağlantı isteme formu gösterilir.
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
  return typeof token === "string" && token ? <AuthForm mode="newPassword" /> : <AuthForm mode="reset" />;
}

function FormSkeleton() {
  return (
    <div role="status" aria-label="Sayfa yükleniyor" className="mx-auto max-w-sm px-5 pt-14 pb-20">
      <Skeleton className="h-9 w-3/5" />
      <Skeleton className="mt-3 h-4 w-full" />
      <Skeleton className="mt-8 h-12 w-full" />
      <Skeleton className="mt-5 h-12 w-full rounded-full" />
    </div>
  );
}
