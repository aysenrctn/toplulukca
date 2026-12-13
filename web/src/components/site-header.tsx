"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AccountMenu, NotificationsMenu } from "./header-menus";
import { useSession } from "./session";
import { Icon, buttonClass, cx } from "./ui";
import { institution } from "@/config/institution";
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
        <span className="absolute top-0 left-3 size-6 rounded-full bg-peach mix-blend-multiply" />
      </span>
      <span className="font-display text-[21px] font-semibold text-berry">toplulukça</span>
    </Link>
  );
}

export function SiteHeader({ user, notifications }: { user: CurrentUser; notifications: Notification[] }) {
  const path = usePathname();
  const { loggedIn } = useSession();
  const nav = loggedIn ? memberNav : visitorNav;
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-5 sm:gap-6">
        <Logo />
        <span className="hidden rounded-md border border-line px-2 py-0.5 text-xs font-medium text-muted sm:inline">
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
      <nav className="flex gap-1 border-t border-line-2 px-5 py-2 md:hidden">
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
