import Link from "next/link";
import { useId, type ReactNode } from "react";
import { Logo } from "./logo";
import { StandArt } from "./stand-art";

const NAV = [
  { href: "/topluluklar", label: "Topluluklar" },
  { href: "/bu-hafta", label: "Bu hafta" },
];

/*
  Giriş, kayıt ve şifre sayfaları: solda form, sağda iç içe pembe daireler ve stand çizimi.
  Dar ekranda çizim yoktur; daireler sağ üst köşede küçük durur.
*/
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate overflow-hidden lg:grid lg:min-h-svh lg:grid-cols-2">
      <div className="flex flex-col px-5 pt-5 pb-24 lg:px-12 lg:pt-7 lg:pb-12">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
          <Logo />
          <nav aria-label="Site" className="-mx-3 flex">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className="inline-flex h-11 items-center rounded-full px-3 text-sm font-medium text-ink-2 transition-colors hover:text-ink hover:underline hover:underline-offset-4"
              >
                {n.label}
              </Link>
            ))}
          </nav>
        </div>
        <main className="mx-auto w-full max-w-sm pt-10 lg:my-auto lg:py-8">{children}</main>
      </div>
      <div className="relative max-lg:hidden">
        <Circles className="absolute inset-0 -z-10 size-full" />
        <div className="sticky top-0 flex h-svh items-center justify-center py-10 pr-6 pl-20">
          <StandArt className="h-full max-h-160 w-full" />
        </div>
      </div>
      <Circles className="absolute -top-36 -right-36 -z-10 size-72 rounded-full lg:hidden" />
    </div>
  );
}

function Circles({ className }: { className?: string }) {
  // Sayfada iki kez çizilir; gradyan kimliği her birinde ayrı olmalı.
  const id = useId();
  return (
    <svg viewBox="0 0 640 900" preserveAspectRatio="xMinYMid slice" aria-hidden className={className}>
      <defs>
        <linearGradient id={id} x1="200" x2="640" y1="0" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" style={{ stopColor: "color-mix(in oklab, var(--color-berry) 8%, var(--color-pink))" }} />
          <stop offset="1" style={{ stopColor: "color-mix(in oklab, var(--color-berry) 26%, var(--color-pink))" }} />
        </linearGradient>
      </defs>
      <circle cx="580" cy="450" r="580" fill="var(--color-blush)" />
      <circle cx="670" cy="450" r="580" fill="var(--color-pink)" />
      <circle cx="790" cy="450" r="580" fill={`url(#${id})`} />
    </svg>
  );
}
