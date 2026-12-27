"use client";

import Form from "next/form";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AccountMenu, LOGIN_LINK, NotificationsMenu, SIGNUP_LINK, SampleNotificationsMenu } from "./header-menus";
import { Logo } from "./logo";
import { useSession } from "./session";
import { VerifyNotice } from "./verify-notice";
import { Icon, Skeleton, buttonClass, cx } from "./ui";
import { PREVIEW } from "@/config/preview";
import { institution } from "@/config/institution";
import { isAdminPath, isAuthPath, isWavePath } from "@/lib/chrome";
import { withReturn } from "@/lib/return-path";
import type { Notification } from "@/lib/types";

// Ana sayfa giriş yapmış öğrencide haftalık ajandadır; ziyaretçi ana sayfaya logodan döner.
const visitorNav = [
  { href: "/topluluklar", label: "Topluluklar" },
  { href: "/bu-hafta", label: "Bu hafta" },
  { href: "/topluluk-ac", label: "Topluluk aç" },
];
const memberNav = [
  { href: "/", label: "Bu hafta" },
  { href: "/topluluklar", label: "Topluluklar" },
  { href: "/topluluk-ac", label: "Topluluk aç" },
];

export function SiteHeader({ sampleNotifications }: { sampleNotifications: Notification[] }) {
  const path = usePathname();
  const { status, user, loggedIn, refresh } = useSession();
  // Dalgalı sayfalarda menü en üstteyken saydam, kaydırınca düz beyaz.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const clear = isWavePath(path) && !scrolled;
  const nav = loggedIn ? memberNav : visitorNav;
  const active = (href: string) =>
    href === "/topluluklar" ? path === href || path.startsWith("/k/") : path === href || (href === "/" && path === "/bu-hafta");
  // Kendi arama kutusu olan sayfalarda menüde ikinci bir arama gösterilmez.
  const ownSearch = path === "/topluluklar" || (path === "/" && !loggedIn);

  if (isAuthPath(path) || isAdminPath(path)) return null;

  return (
    <header
      className={cx(
        "sticky top-0 z-30 border-b transition-[background-color,border-color]",
        clear ? "border-transparent bg-transparent" : "border-line bg-surface",
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-5 max-[23.75rem]:gap-1 max-[23.75rem]:px-3 sm:gap-6">
        <Logo />
        <span
          className={cx(
            "hidden rounded-md border px-2 py-0.5 text-xs font-medium text-ink-2 sm:inline",
            clear ? "border-muted/40" : "border-line",
          )}
        >
          {institution.shortName}
        </span>
        <nav className="ml-2 hidden items-center gap-1 lg:flex">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cx(
                "rounded-full px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-[color,background-color,border-color]",
                active(n.href) ? "bg-ink text-on-accent" : "text-ink-2 hover:bg-line-2",
              )}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex-1" />
        {!ownSearch && (
          <Form
            action="/topluluklar"
            role="search"
            className={cx(
              "hidden h-11 w-64 items-center gap-2 rounded-full border bg-surface px-4 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-berry xl:flex",
              clear ? "border-muted" : "border-field",
            )}
          >
            <Icon name="search" className="size-5 shrink-0 text-muted" />
            <input
              type="search"
              name="q"
              aria-label="Topluluk ara"
              placeholder="Topluluk ara"
              className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
            />
          </Form>
        )}
        {status === "loading" ? (
          // Hangi düğmelerin çıkacağı belli olana kadar yer tutar; ziyaretçi düğmeleri görünüp kaybolmaz
          <Skeleton className="h-9 w-24 rounded-full" />
        ) : user ? (
          <div className="flex items-center gap-1">
            {PREVIEW ? <SampleNotificationsMenu initial={sampleNotifications} /> : <NotificationsMenu key={user.email} />}
            <AccountMenu user={user} />
          </div>
        ) : status === "error" ? (
          // Giriş yapılmış mı bilinmiyor; "Giriş yap" demek yanıltıcı olur
          <div role="status" className="flex items-center gap-2 text-sm text-ink-2">
            <span className="max-sm:sr-only">Hesabına ulaşılamıyor</span>
            <button type="button" onClick={() => void refresh()} className={buttonClass("outline", "sm")}>
              Tekrar dene
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1">
            {/* 320 px telefonda ikisi sığmaz; girişe "Hesap aç" sayfasının başlığından geçilir */}
            <Link id={LOGIN_LINK} href={withReturn("/giris", path)} className={cx(buttonClass("ghost", "sm"), "max-[21rem]:hidden")}>
              Giriş yap
            </Link>
            <Link id={SIGNUP_LINK} href={withReturn("/kayit", path)} className={buttonClass("dark", "sm")}>
              Hesap aç
            </Link>
          </div>
        )}
      </div>
      <nav className={cx("flex gap-1 border-t px-5 py-2 lg:hidden", clear ? "border-transparent" : "border-line-2")}>
        {nav.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={cx(
              "rounded-full px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-[color,background-color,border-color]",
              active(n.href) ? "bg-ink text-on-accent" : "text-ink-2",
            )}
          >
            {n.label}
          </Link>
        ))}
      </nav>
      <VerifyNotice />
    </header>
  );
}
