"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { ClubMark, buttonClass, cx } from "./ui";
import { PREVIEW } from "@/config/preview";
import { SESSION_PATH, api, onSessionLost } from "@/lib/api";
import { isApiError } from "@/lib/api-errors";
import { withReturn } from "@/lib/return-path";
import type { Club, CurrentUser } from "@/lib/types";
import { afterRefresh, toCurrentUser, type UserResponse } from "@/lib/user";

/*
  Oturum tarayıcıda GET /auth/me ile okunur; sayfalar statik üretildiği için kişinin bilgisi HTML'e girmez.
  Buradaki `loggedIn` yalnızca görünüm içindir, yetkiyi her istekte backend denetler.
  Tasarım incelemesinde (config/preview.ts) istek atılmaz, sahte oturum kullanılır.
*/
type SessionState =
  /** İlk yanıt bekleniyor */
  | { status: "loading"; user: null }
  | { status: "visitor"; user: null }
  /** Sunucuya ulaşılamadı: giriş yapılmış mı bilinmiyor */
  | { status: "error"; user: null }
  | { status: "member"; user: CurrentUser };

type Session = SessionState & {
  loggedIn: boolean;
  /** Oturumu sunucudan yeniden okur; ulaşılamazsa açık oturum ekranda kalır */
  refresh: () => Promise<void>;
  /** Giriş ya da kayıt yanıtındaki kişiyle oturumu başlatır; cookie yanıtla gelmiştir */
  signIn: (user: UserResponse) => void;
  /** Hesap bilgisi değişince (ör. ad) sunucuya yeniden sormadan günceller */
  setUser: (user: CurrentUser) => void;
  /** Bütün cihazlardaki oturumları kapatır; başarısızsa ApiError fırlatır */
  logout: () => Promise<void>;
  /** Yalnızca tasarım incelemesinde: sahte oturum. Diğer durumda bir şey yapmaz. */
  setPreview: (view: PreviewView) => void;
};

type PreviewView = "visitor" | "unverified" | "member";

const VISITOR: SessionState = { status: "visitor", user: null };

const LOADING: SessionState = { status: "loading", user: null };

async function readSession(): Promise<SessionState> {
  try {
    return { status: "member", user: toCurrentUser(await api<UserResponse>(SESSION_PATH)) };
  } catch (error) {
    return isApiError(error, "UNAUTHENTICATED") ? VISITOR : { status: "error", user: null };
  }
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ previewUser, children }: { previewUser?: CurrentUser; children: ReactNode }) {
  const [state, setState] = useState<SessionState>(PREVIEW ? VISITOR : LOADING);

  const refresh = useCallback(async () => {
    if (PREVIEW) return;
    // Giriş yapmış kişinin ekranı yenilenirken iskelete dönmesin.
    setState((s) => (s.status === "member" ? s : LOADING));
    const next = await readSession();
    setState((s) => afterRefresh(s, next));
  }, []);

  const setUser = useCallback(
    // Yanıt gelene kadar çıkış yapıldıysa oturum geri açılmış gibi görünmesin.
    (user: CurrentUser) => setState((s) => (s.status === "member" ? { status: "member", user } : s)),
    [],
  );

  const signIn = useCallback((user: UserResponse) => setState({ status: "member", user: toCurrentUser(user) }), []);

  const logout = useCallback(async () => {
    if (!PREVIEW) await api("/auth/logout", { method: "POST" });
    setState(VISITOR);
  }, []);

  const setPreview = useCallback(
    (view: PreviewView) => {
      if (!PREVIEW || !previewUser) return;
      setState(
        view === "visitor" ? VISITOR : { status: "member", user: { ...previewUser, emailVerified: view === "member" } },
      );
    },
    [previewUser],
  );

  useEffect(() => {
    if (PREVIEW) return;
    const read = () => void readSession().then(setState);
    read();
    // Oturum başka sekmede ya da cihazda kapanmışsa ilk istek bunu söyler; ekran da güncellensin.
    return onSessionLost(read);
  }, []);

  // Doğrulama bağlantısı çoğunlukla başka sekmede açılır: bu sekmeye dönülünce uyarı kendiliğinden kalksın.
  const waitingVerification = state.user !== null && !state.user.emailVerified;
  useEffect(() => {
    if (!waitingVerification) return;
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [waitingVerification, refresh]);

  const session = useMemo(
    () => ({ ...state, loggedIn: state.status === "member", refresh, signIn, setUser, logout, setPreview }),
    [state, refresh, signIn, setUser, logout, setPreview],
  );
  return <SessionContext value={session}>{children}</SessionContext>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession, SessionProvider içinde kullanılmalı.");
  return session;
}

/** Giriş yapmış ama e-posta adresini doğrulamamış kullanıcı (karar #11): başvuru ve kayıt yapamaz */
export function useNeedsVerification() {
  const { user } = useSession();
  return user !== null && !user.emailVerified;
}

const SESSION_VIEWS = [
  { id: "visitor", label: "Ziyaretçi" },
  { id: "unverified", label: "Doğrulanmamış" },
  { id: "member", label: "Giriş yapmış" },
] as const;

/* Sağ altta: ziyaretçi, e-postası doğrulanmamış ve giriş yapmış görünümler arasında geçiş (yalnızca tasarım incelemesi) */
export function SessionSwitch() {
  const { user, setPreview } = useSession();
  if (!PREVIEW) return null;
  const current: PreviewView = !user ? "visitor" : user.emailVerified ? "member" : "unverified";
  return (
    <div className="fixed right-4 bottom-4 z-40 flex items-center gap-1 rounded-full border border-dashed border-ink-2/40 bg-surface/95 p-1 text-xs shadow-sm max-sm:hidden">
      {SESSION_VIEWS.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => setPreview(o.id)}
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
  const path = usePathname();
  const { status, loggedIn, refresh } = useSession();
  // Oturum yeni okunduysa (ilk yükleme ya da "Tekrar dene") pencereye gerek kalmaz.
  useEffect(() => {
    if (loggedIn) onClose();
  }, [loggedIn, onClose]);
  // Giriş yapmış olabilir: oturum bilinmiyorken "giriş yap" denmez.
  const unknown = status === "error" || status === "loading";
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
          {status === "error"
            ? "Hesabına şu anda ulaşılamıyor"
            : status === "loading"
              ? "Hesabına bağlanılıyor"
              : `${action} için giriş yap`}
        </h2>
        <p className="mt-2 text-sm text-ink-2">
          {status === "error"
            ? "Sunucudan yanıt alamadık. İnternet bağlantını kontrol edip tekrar dene."
            : status === "loading"
              ? "Birkaç saniye sürebilir."
              : "Başvurularını ve kayıtlarını tek yerden takip edebilmen için bir hesap gerekiyor."}
        </p>
        <div className="mt-6 flex flex-col gap-2">
          {unknown ? (
            <>
              {/* aria-disabled: yeniden denenirken odak düğmede kalır */}
              <button
                type="button"
                onClick={status === "loading" ? undefined : () => void refresh()}
                aria-disabled={status === "loading"}
                aria-busy={status === "loading"}
                className={buttonClass("primary", "lg")}
              >
                {status === "loading" ? "Bağlanılıyor…" : "Tekrar dene"}
              </button>
              <button type="button" onClick={onClose} className={buttonClass("ghost")}>
                Kapat
              </button>
            </>
          ) : (
            <>
              <Link href={withReturn("/kayit", path)} className={buttonClass("primary", "lg")}>
                Hesap aç
              </Link>
              <Link href={withReturn("/giris", path)} className={buttonClass("ghost")}>
                Zaten hesabım var, giriş yap
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
