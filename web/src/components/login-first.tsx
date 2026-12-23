"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useSession } from "./session";
import { ButtonLink, Skeleton, buttonClass } from "./ui";
import { withReturn } from "@/lib/return-path";
import type { CurrentUser } from "@/lib/types";

/* Yalnızca hesabı olanın görebileceği bölüm: oturum okunurken iskelet, okunamazsa tekrar deneme, ziyaretçiye giriş kutusu */
export function MembersArea({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children: (user: CurrentUser) => ReactNode;
}) {
  const { status, user } = useSession();
  if (user) return children(user);
  if (status === "loading") return <SessionSkeleton />;
  if (status === "error") return <SessionError />;
  return <LoginFirst title={title} text={text} />;
}

export function SessionSkeleton() {
  return (
    <div role="status" aria-label="Hesabın yükleniyor">
      <Skeleton className="h-7 w-2/5" />
      <Skeleton className="mt-4 h-24 w-full" />
      <Skeleton className="mt-3 h-24 w-full" />
    </div>
  );
}

/* Sunucuya ulaşılamadı: giriş yapmış kişiye "giriş yap" demek yanıltıcı olurdu */
export function SessionError() {
  const { refresh } = useSession();
  return (
    <section role="alert" className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
      <h2 className="text-xl font-semibold">Hesabına şu anda ulaşılamıyor</h2>
      <p className="mt-2 text-ink-2">Sunucudan yanıt alamadık. İnternet bağlantını kontrol edip tekrar dene.</p>
      <button type="button" onClick={() => void refresh()} className={`${buttonClass("primary")} mt-6`}>
        Tekrar dene
      </button>
    </section>
  );
}

/* Yalnızca hesabı olanın görebileceği sayfada ziyaretçiye gösterilen kutu */
function LoginFirst({ title, text }: { title: string; text: string }) {
  const path = usePathname();
  return (
    <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mt-2 text-ink-2">{text}</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <ButtonLink href={withReturn("/giris", path)} variant="primary">
          Giriş yap
        </ButtonLink>
        <ButtonLink href={withReturn("/kayit", path)} variant="ghost">
          Hesap aç
        </ButtonLink>
      </div>
    </section>
  );
}
