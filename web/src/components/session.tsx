"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { ClubMark, buttonClass, cx } from "./ui";
import type { Club } from "@/lib/types";

/*
  Tasarım örneği için sahte oturum. Gerçek kimlik doğrulama gelince
  bu dosya sunucu tarafındaki oturumla değiştirilecek (`/auth/me`, `emailVerified`).
*/
type Session = {
  loggedIn: boolean;
  /** E-posta adresi doğrulandı mı (karar #11). Doğrulanmamış kullanıcı başvuru ve kayıt yapamaz. */
  emailVerified: boolean;
  setLoggedIn: (v: boolean) => void;
  setEmailVerified: (v: boolean) => void;
};

const SessionContext = createContext<Session>({
  loggedIn: false,
  emailVerified: true,
  setLoggedIn: () => {},
  setEmailVerified: () => {},
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [loggedIn, setLoggedIn] = useState(false);
  const [emailVerified, setEmailVerified] = useState(true);
  return (
    <SessionContext value={{ loggedIn, emailVerified, setLoggedIn, setEmailVerified }}>{children}</SessionContext>
  );
}

export function useSession() {
  return useContext(SessionContext);
}

/** Giriş yapmış ama e-posta adresini doğrulamamış kullanıcı */
export function useNeedsVerification() {
  const { loggedIn, emailVerified } = useSession();
  return loggedIn && !emailVerified;
}

const SESSION_VIEWS = [
  { id: "visitor", label: "Ziyaretçi", loggedIn: false, verified: true },
  { id: "unverified", label: "Doğrulanmamış", loggedIn: true, verified: false },
  { id: "member", label: "Giriş yapmış", loggedIn: true, verified: true },
] as const;

/* Sağ altta: ziyaretçi, e-postası doğrulanmamış ve giriş yapmış görünümler arasında geçiş (yalnızca tasarım incelemesi) */
export function SessionSwitch() {
  const { loggedIn, emailVerified, setLoggedIn, setEmailVerified } = useSession();
  const current = !loggedIn ? "visitor" : emailVerified ? "member" : "unverified";
  return (
    <div className="fixed right-4 bottom-4 z-40 flex items-center gap-1 rounded-full border border-dashed border-ink-2/40 bg-surface/95 p-1 text-xs shadow-sm max-sm:hidden">
      {SESSION_VIEWS.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => {
            setLoggedIn(o.loggedIn);
            setEmailVerified(o.verified);
          }}
          className={cx(
            "rounded-full px-2.5 py-1 font-medium whitespace-nowrap",
            current === o.id ? "bg-ink text-on-accent" : "text-ink-2 hover:bg-line-2",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* Pencereler Esc ile kapanır */
export function useEscape(onClose: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
}

/* Pencere açılınca odağı içeri al, Tab ile içeride tut, kapanınca açan öğeye geri ver */
export function useDialogFocus(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const box = ref.current;
    if (!box) return;
    const items = () =>
      Array.from(
        box.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
        ),
      );
    // Pencerenin boş yerine tıklanınca odak arkadaki sayfaya değil pencereye gelsin.
    box.tabIndex = -1;
    box.style.outline = "none";
    items()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const list = items();
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    box.addEventListener("keydown", onKey);
    return () => {
      box.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [ref]);
}

/* Ziyaretçi bir işlem yapmak istediğinde: önce hesap */
export function AuthPrompt({
  club,
  action,
  onClose,
}: {
  club?: Pick<Club, "initials" | "tint" | "short">;
  action: string;
  onClose: () => void;
}) {
  useEscape(onClose);
  const box = useRef<HTMLDivElement>(null);
  useDialogFocus(box);
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-ink/30 sm:place-items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal
        ref={box}
        aria-labelledby="auth-title"
        className="w-full max-w-sm rounded-t-3xl bg-surface p-7 text-center sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {club && (
          <div className="mb-4 flex justify-center">
            <ClubMark club={club} size="lg" />
          </div>
        )}
        <h2 id="auth-title" className="text-xl font-semibold">
          {action} için giriş yap
        </h2>
        <p className="mt-2 text-sm text-ink-2">
          Başvurularını ve kayıtlarını tek yerden takip edebilmen için bir hesap gerekiyor.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Link href="/kayit" className={buttonClass("primary", "lg")}>
            Hesap aç
          </Link>
          <Link href="/giris" className={buttonClass("ghost")}>
            Zaten hesabım var, giriş yap
          </Link>
        </div>
      </div>
    </div>
  );
}
