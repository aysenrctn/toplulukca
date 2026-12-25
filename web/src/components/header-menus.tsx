"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { PREVIEW } from "@/config/preview";
import { errorText } from "@/lib/api-errors";
import { formatDate } from "@/lib/format";
import { loadManaged } from "@/lib/manage";
import type { CurrentUser, Notification } from "@/lib/types";
import { useLoad } from "@/lib/use-load";
import { useEscape, useSession } from "./session";
import { ClubMark, Icon, cx } from "./ui";

/* Açılır panel: Esc ve dışarı tıklama ile kapanır, odak tetikleyiciye döner */
function Popover({
  label,
  trigger,
  triggerClass,
  children,
}: {
  label: string;
  trigger: ReactNode;
  triggerClass: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const buttonId = useId();
  const close = () => {
    setOpen(false);
    document.getElementById(buttonId)?.focus();
  };

  useEscape(() => open && close());
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        id={buttonId}
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={triggerClass}
      >
        {trigger}
      </button>
      {open && (
        <div className="absolute top-full right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] origin-top-right animate-rise rounded-2xl border border-line bg-surface p-2 shadow-lift">
          {children(close)}
        </div>
      )}
    </div>
  );
}

export function NotificationsMenu({ initial }: { initial: Notification[] }) {
  const [items, setItems] = useState(initial);
  const unread = items.filter((n) => !n.read).length;

  return (
    <Popover
      label={unread ? `Bildirimler, ${unread} okunmamış` : "Bildirimler"}
      triggerClass="relative grid size-11 place-items-center rounded-full text-ink-2 transition-[color,background-color,border-color] hover:bg-line-2"
      trigger={
        <>
          <Icon name="bell" className="size-5" />
          {unread > 0 && <span aria-hidden className="absolute top-2 right-2 size-2 rounded-full bg-berry ring-2 ring-surface" />}
        </>
      }
    >
      {(close) => (
        <>
          <div className="flex items-center justify-between px-3 pt-2 pb-1">
            <p className="font-display font-semibold">Bildirimler</p>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => setItems((all) => all.map((n) => ({ ...n, read: true })))}
                className="rounded-full px-3 py-2 text-sm font-medium text-ink-2 transition-colors hover:bg-line-2"
              >
                Hepsini okundu say
              </button>
            )}
          </div>
          <ul>
            {items.map((n) => {
              const d = formatDate(n.date);
              return (
                <li key={n.id}>
                  <Link
                    href={n.href}
                    onClick={() => {
                      setItems((all) => all.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
                      close();
                    }}
                    className="flex gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-soft"
                  >
                    <ClubMark club={n.club} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className={cx("block text-sm", !n.read && "font-semibold")}>{n.text}</span>
                      <span className="text-sm text-muted">
                        {d.day} {d.month}
                      </span>
                    </span>
                    {!n.read && (
                      <>
                        <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-berry" />
                        <span className="sr-only">Okunmadı</span>
                      </>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="mt-1 border-t border-line-2 pt-1">
            <Link
              href="/bildirim-ayarlari"
              onClick={close}
              className="flex rounded-lg px-3 py-2.5 text-sm font-medium text-ink-2 transition-colors hover:bg-soft"
            >
              Bildirim ayarları
            </Link>
          </div>
        </>
      )}
    </Popover>
  );
}

/** Üst menüdeki ziyaretçi bağlantılarının kimlikleri (site-header.tsx) */
export const LOGIN_LINK = "ust-menu-giris";
export const SIGNUP_LINK = "ust-menu-kayit";

/* Ekranda görünen ilk öğeye odaklanır ("Giriş yap" çok dar ekranda gizlidir) */
const focusVisible = (...ids: string[]) =>
  ids
    .map((id) => document.getElementById(id))
    .find((el) => el && el.getClientRects().length > 0)
    ?.focus();

export function AccountMenu({ user }: { user: CurrentUser }) {
  const { logout } = useSession();
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState("");
  // Çıkışta bu menü kalkar: odak sayfanın başına düşmesin, yerine gelen "Giriş yap"a geçsin.
  const left = useRef(false);
  useEffect(
    () => () => {
      if (left.current) focusVisible(LOGIN_LINK, SIGNUP_LINK);
    },
    [],
  );

  const leave = async (close: () => void) => {
    setLeaving(true);
    setError("");
    left.current = true;
    try {
      await logout();
      close();
    } catch (e) {
      left.current = false;
      setError(errorText(e));
      setLeaving(false);
    }
  };

  return (
    <Popover
      label="Hesap menüsü"
      triggerClass="grid size-11 place-items-center rounded-full border border-line bg-surface text-sm font-semibold text-ink transition-transform active:scale-[0.97]"
      trigger={user.initials}
    >
      {(close) => (
        <div className="p-1">
          <p className="px-3 pt-2 pb-3 font-semibold">{user.name}</p>
          <div className="border-t border-line-2 pt-1">
            <Link
              href="/hesabim"
              onClick={close}
              className="flex rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-soft"
            >
              Hesabım
            </Link>
            <Link
              href="/bildirim-ayarlari"
              onClick={close}
              className="flex rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-soft"
            >
              Bildirim ayarları
            </Link>
            <PanelLinks user={user} close={close} />
            <button
              type="button"
              onClick={leaving ? undefined : () => leave(close)}
              aria-disabled={leaving}
              aria-busy={leaving}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-start text-sm font-medium transition-[color,background-color,border-color] hover:bg-soft"
            >
              {leaving ? "Çıkış yapılıyor…" : "Çıkış yap"}
            </button>
            <p role="alert" className={cx("text-sm font-medium text-no", error && "px-3 pb-2")}>
              {error}
            </p>
          </div>
        </div>
      )}
    </Popover>
  );
}

/* Panel bağlantıları yalnızca yetkisi olana gösterilir; menü açılınca okunur. Örnek oturum iki role de sahiptir. */
function PanelLinks({ user, close }: { user: CurrentUser; close: () => void }) {
  const { data, error } = useLoad(PREVIEW ? null : user.email, loadManaged);
  // Okunamadıysa bağlantı saklanmaz: panel nedenini söyler ve yeniden dener.
  const manages = PREVIEW || !!error || !!data?.length;
  const links = [
    ...(manages ? [{ href: "/yonetim", label: "Topluluk yönetimi" }] : []),
    ...(PREVIEW || user.platformAdmin ? [{ href: "/platform", label: "Platform yönetimi" }] : []),
  ];
  return links.map((l) => (
    <Link
      key={l.href}
      href={l.href}
      onClick={close}
      className="flex rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-soft"
    >
      {l.label}
    </Link>
  ));
}
