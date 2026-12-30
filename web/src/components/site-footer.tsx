"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { independenceNote } from "@/config/institution";
import { PRIVACY_VISIBLE } from "@/config/privacy";
import { TERMS_VISIBLE } from "@/config/terms";
import { isAdminPath, isAuthPath } from "@/lib/chrome";
import { LogoArt } from "./logo";

const link = "inline-flex min-h-11 items-center underline-offset-4 hover:underline focus-visible:outline-on-accent";

export function SiteFooter() {
  const path = usePathname();
  if (isAuthPath(path) || isAdminPath(path)) return null;

  return (
    <footer className="bg-night text-on-accent">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-md">
          <LogoArt className="h-6" />
          <span className="sr-only">Toplulukça</span>
          <p className="mt-4 text-sm">{independenceNote}</p>
          {!PRIVACY_VISIBLE && (
            <p className="mt-3 text-xs">Gizlilik ve KVKK aydınlatma metni yayından önce eklenecek.</p>
          )}
        </div>
        <nav aria-label="Alt menü" className="flex flex-wrap gap-x-6 text-sm sm:-mt-2.5 font-medium">
          <Link href="/topluluklar" className={link}>
            Topluluklar
          </Link>
          <Link href="/bu-hafta" className={link}>
            Bu hafta
          </Link>
          <Link href="/topluluk-ac" className={link}>
            Topluluk aç
          </Link>
          {PRIVACY_VISIBLE && (
            <Link href="/kvkk" className={link}>
              Gizlilik ve KVKK
            </Link>
          )}
          {TERMS_VISIBLE && (
            <Link href="/kullanim-kosullari" className={link}>
              Kullanım koşulları
            </Link>
          )}
          <a href="https://github.com/aysenrctn/toplulukca" className={link}>
            Kaynak kodu
          </a>
        </nav>
      </div>
    </footer>
  );
}
