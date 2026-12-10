"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { formatDate } from "@/lib/format";
import { currentUser, getClub, notifications as initial } from "@/mocks/data";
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
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
        className={triggerClass}
      >
        {trigger}
      </button>
      {open && (
        <div className="absolute top-full right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] origin-top-right animate-rise rounded-3xl border border-line bg-surface p-2 shadow-lift">
          {children(close)}
        </div>
      )}
    </div>
  );
}

export function NotificationsMenu() {
  const [items, setItems] = useState(initial);
  const unread = items.filter((n) => !n.read).length;

  return (
    <Popover
      label={unread ? `Bildirimler, ${unread} okunmamış` : "Bildirimler"}
      triggerClass="relative grid size-11 place-items-center rounded-full text-ink-2 transition-[color,background-color,border-color] hover:bg-line-2"
      trigger={
        <>
          <Icon name="bell" className="size-5" />
          {unread > 0 && <span className="absolute top-2 right-2 size-2 rounded-full bg-berry ring-2 ring-surface" />}
        </>
      }
    >
      {(close) => (
        <>
          <div className="flex items-center justify-between px-3 pt-2 pb-1">
            <p className="font-display font-bold">Bildirimler</p>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => setItems((all) => all.map((n) => ({ ...n, read: true })))}
                className="rounded-full px-2.5 py-1.5 text-sm font-semibold text-ink-2 hover:bg-line-2"
              >
                Hepsini okundu say
              </button>
            )}
          </div>
          <ul>
            {items.map((n) => {
              const club = getClub(n.club)!;
              const d = formatDate(n.date);
              return (
                <li key={n.id}>
                  <Link
                    href={n.href}
                    onClick={() => {
                      setItems((all) => all.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
                      close();
                    }}
                    className="flex gap-3 rounded-2xl px-3 py-2.5 transition-[color,background-color,border-color] hover:bg-soft"
                  >
                    <ClubMark club={club} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className={cx("block text-sm", !n.read && "font-semibold")}>{n.text}</span>
                      <span className="text-xs text-muted">
                        {d.day} {d.month}
                      </span>
                    </span>
                    {!n.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-berry" aria-label="okunmadı" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Popover>
  );
}

export function AccountMenu() {
  const { setLoggedIn } = useSession();
  return (
    <Popover
      label="Hesap menüsü"
      triggerClass="grid size-11 place-items-center rounded-full bg-lilac text-sm font-bold text-ink transition-transform active:scale-[0.97]"
      trigger={currentUser.initials}
    >
      {(close) => (
        <div className="p-1">
          <p className="px-3 pt-2 pb-3">
            <span className="block font-semibold">{currentUser.name}</span>
            <span className="text-sm text-muted">BANÜ öğrencisi</span>
          </p>
          <div className="border-t border-line-2 pt-1">
            <span className="flex items-center justify-between rounded-2xl px-3 py-2.5 text-sm text-muted" aria-disabled>
              Hesabım <span className="rounded-full bg-line-2 px-2 py-0.5 text-xs font-semibold">yakında</span>
            </span>
            <button
              type="button"
              onClick={() => {
                close();
                setLoggedIn(false);
              }}
              className="flex w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-left text-sm font-semibold transition-[color,background-color,border-color] hover:bg-soft"
            >
              Çıkış yap
            </button>
          </div>
        </div>
      )}
    </Popover>
  );
}
