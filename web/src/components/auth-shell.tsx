import Link from "next/link";
import type { ReactNode } from "react";
import { Ribbon } from "./ribbon";
import { Logo } from "./site-header";
import { Icon } from "./ui";

const POINTS = [
  { icon: "users", text: "Kulüplere başvur, sonucu buradan takip et" },
  { icon: "calendar", text: "Etkinliğe kaydol, takvimine ekle" },
  { icon: "bell", text: "Üye olduğun kulüplerin duyurularını oku" },
] as const;

/* Giriş, kayıt ve şifre sayfaları: solda pembe tanıtım, sağda form. Dar ekranda alt alta gelir. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="grid lg:min-h-svh lg:grid-cols-2">
      <div className="flex flex-col overflow-hidden bg-pink px-5 pt-6 pb-8 lg:px-12 lg:pt-8 lg:pb-18">
        <div className="flex">
          <Logo />
        </div>
        <div className="mx-auto w-full max-w-lg pt-6 lg:my-auto lg:pt-0">
          <p className="font-display text-[32px] leading-[1.08] font-semibold tracking-[-0.02em] text-balance lg:text-5xl">
            Başvuruların ve kayıtların tek hesapta
          </p>
          <ul className="mt-7 grid gap-3.5 text-[17px] max-lg:hidden">
            {POINTS.map((p) => (
              <li key={p.text} className="flex items-center gap-2.5">
                <Icon name={p.icon} className="size-5 shrink-0" />
                {p.text}
              </li>
            ))}
          </ul>
        </div>
        <div className="-mx-12 mt-4 max-lg:hidden">
          <Ribbon variant="panel" />
        </div>
      </div>
      <main className="flex flex-col px-5 pt-6 pb-20 lg:px-12 lg:pt-8">
        <p className="text-end text-sm">
          <Link href="/kulupler" className="font-medium text-ink-2 underline underline-offset-2">
            Kulüplere dön
          </Link>
        </p>
        <div className="mx-auto w-full max-w-sm pt-8 lg:my-auto lg:pt-0">{children}</div>
      </main>
    </div>
  );
}
