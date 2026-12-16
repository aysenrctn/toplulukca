"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AccountMenu, NotificationsMenu } from "./header-menus";
import { useSession } from "./session";
import { Icon, buttonClass, cx } from "./ui";
import { institution } from "@/config/institution";
import { isAuthPath, isWavePath } from "@/lib/chrome";
import type { CurrentUser, Notification } from "@/lib/types";

// Ana sayfa ziyaretçide kulüp panosu, giriş yapmış öğrencide haftalık ajanda.
const visitorNav = [
  { href: "/", label: "Kulüpler" },
  { href: "/bu-hafta", label: "Bu hafta" },
];
const memberNav = [
  { href: "/", label: "Bu hafta" },
  { href: "/kulupler", label: "Kulüpler" },
];

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="Toplulukça ana sayfa">
      <span aria-hidden className="relative h-6 w-9">
        <span className="absolute top-0 left-0 size-6 rounded-full bg-berry" />
        <span className="absolute top-0 left-3 size-6 rounded-full bg-[#f0a48e] mix-blend-multiply" />
      </span>
      <span className="font-display text-[21px] font-semibold text-berry">toplulukça</span>
    </Link>
  );
}

export function SiteHeader({ user, notifications }: { user: CurrentUser; notifications: Notification[] }) {
  const path = usePathname();
  const { loggedIn } = useSession();
  // Dalgalı sayfalarda menü en üstteyken saydam, kaydırınca düz beyaz.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const clear = isWavePath(path, loggedIn) && !scrolled;
  const nav = loggedIn ? memberNav : visitorNav;
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  if (isAuthPath(path)) return null;

  return (
    <header
      className={cx(
        "sticky top-0 z-30 border-b transition-[background-color,border-color]",
        clear ? "border-transparent bg-transparent" : "border-line bg-surface",
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-5 sm:gap-6">
        <Logo />
        <span
          className={cx(
            "hidden rounded-md border px-2 py-0.5 text-xs font-medium text-ink-2 sm:inline",
            clear ? "border-muted/40" : "border-line",
          )}
        >
          {institution.shortName}
        </span>
        <nav className="ml-2 hidden items-center gap-1 md:flex">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cx(
                "rounded-full px-4 py-2.5 text-sm font-medium transition-[color,background-color,border-color]",
                active(n.href) ? "bg-ink text-on-accent" : "text-ink-2 hover:bg-line-2",
              )}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex-1" />
        <Link
          href="/kulupler"
          className="hidden h-11 w-64 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm text-muted transition-[color,background-color,border-color] hover:border-ink-2 lg:flex"
        >
          <Icon name="search" />
          Kulüp ara
        </Link>
        {loggedIn ? (
          <div className="flex items-center gap-1">
            <NotificationsMenu initial={notifications} />
            <AccountMenu user={user} />
          </div>
        ) : (
          <div className="flex items-center gap-1">
            <Link href="/giris" className={buttonClass("ghost", "sm")}>
              Giriş yap
            </Link>
            <Link href="/kayit" className={buttonClass("dark", "sm")}>
              Hesap aç
            </Link>
          </div>
        )}
      </div>
      <nav className={cx("flex gap-1 border-t px-5 py-2 md:hidden", clear ? "border-transparent" : "border-line-2")}>
        {nav.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={cx(
              "rounded-full px-4 py-2.5 text-sm font-medium transition-[color,background-color,border-color]",
              active(n.href) ? "bg-ink text-on-accent" : "text-ink-2",
            )}
          >
            {n.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
