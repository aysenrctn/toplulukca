"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AuthResult, StateMark } from "./auth-result";
import { SessionError, SessionSkeleton } from "./login-first";
import { PreviewSwitch } from "./preview-switch";
import { useSession } from "./session";
import { ButtonLink, buttonClass, cx } from "./ui";
import { PREVIEW } from "@/config/preview";
import { api } from "@/lib/api";
import { errorText, isApiError } from "@/lib/api-errors";
import { isDeadLink } from "@/lib/auth-errors";
import { withReturn } from "@/lib/return-path";

/*
  E-posta doğrulama (karar #11, plan 7.2). Tasarım incelemesinde (config/preview.ts) istek atılmaz.
  - Bağlantı 24 saat geçerli ve tek kullanımlık; yeni bağlantı istenince eskisi geçersiz olur.
  - Doğrulama bir düğmeyle yapılır, sayfa açılınca kendiliğinden yapılmaz: bazı e-posta
    servisleri bağlantıları önceden açıp tarar. Kendiliğinden doğrulansaydı başkasının adresiyle
    açılan hesap, adres sahibi hiçbir şey yapmadan doğrulanmış olurdu.
*/

const VALID_HOURS = 24;

/* Kayıttan sonra ya da uyarıdaki bağlantıdan gelinen ekran: gelen kutuna bak, gerekirse yeniden iste */
export function CheckInbox({ returnTo }: { returnTo: string | null }) {
  const { status, user } = useSession();

  if (status === "loading") return <SessionSkeleton />;
  if (status === "error") return <SessionError />;
  if (!user)
    return (
      <>
        <StateMark icon="mail" tone="plain" />
        <h1 className="mt-6 text-3xl leading-tight font-semibold">E-postanı doğrula</h1>
        <p className="mt-2 text-ink-2">
          Doğrulama bağlantısını e-postandan açabilirsin. Yeni bir bağlantı istemek için önce giriş yap.
        </p>
        <ButtonLink href={withReturn("/giris", "/eposta-dogrula")} variant="primary" size="lg" className="mt-8 w-full">
          Giriş yap
        </ButtonLink>
      </>
    );

  if (user.emailVerified)
    return (
      <AuthResult icon="check" tone="ok" title="E-posta adresin doğrulanmış">
        <p className="mt-2 text-ink-2">Topluluklara başvurabilir ve etkinliklere kayıt olabilirsin.</p>
        <ButtonLink href={returnTo ?? "/topluluklar"} variant="primary" size="lg" className="mt-8 w-full">
          {returnTo ? "Kaldığın sayfaya dön" : "Topluluklara göz at"}
        </ButtonLink>
      </AuthResult>
    );

  return (
    <>
      <StateMark icon="mail" tone="plain" />
      <h1 className="mt-6 text-3xl leading-tight font-semibold">E-postanı doğrula</h1>
      <p className="mt-2 text-ink-2">
        <span className="font-semibold break-all text-ink">{user.email}</span> adresine bir doğrulama bağlantısı gönderdik.
        Bağlantı {VALID_HOURS} saat geçerli.
      </p>
      <p className="mt-4 text-sm text-ink-2">
        Doğrulayana kadar siteyi gezebilirsin; topluluklara başvurmak ve etkinliklere kayıt olmak için adresini
        doğrulaman gerekiyor.
      </p>

      <ButtonLink href={returnTo ?? "/topluluklar"} variant="primary" size="lg" className="mt-8 w-full">
        {returnTo ? "Kaldığın sayfaya dön" : "Topluluklara göz at"}
      </ButtonLink>

      <ResendLink />
    </>
  );
}

/* Yeniden gönderme: backend dakikada 3 istek kabul eder; gönderdikten sonra kısa bir süre beklenir */
const RESEND_WAIT_SECONDS = 30;

function ResendLink() {
  const { refresh } = useSession();
  const [sending, setSending] = useState(false);
  const [wait, setWait] = useState(0);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const resend = async () => {
    if (PREVIEW) {
      setResult({ ok: false, text: "Gönderilmedi: tasarım incelemesinde istek atılmaz." });
      return;
    }
    setSending(true);
    setResult(null);
    try {
      await api("/auth/resend-verification", { method: "POST" });
      // Adres bu arada başka cihazda doğrulandıysa backend e-posta göndermez; oturum yenilenince sayfa bunu gösterir.
      await refresh();
      setResult({ ok: true, text: "Yeni bağlantıyı gönderdik. Birkaç dakika içinde gelmezse istenmeyen klasörüne bak." });
      setWait(RESEND_WAIT_SECONDS);
    } catch (error) {
      setResult({ ok: false, text: errorText(error) });
      if (isApiError(error, "TOO_MANY_REQUESTS")) setWait(RESEND_WAIT_SECONDS);
    }
    setSending(false);
  };

  return (
    <div className="mt-8 border-t border-line-2 pt-5 text-sm">
      <p className="font-semibold">E-posta gelmedi mi?</p>
      <p className="mt-1 text-ink-2">
        İstenmeyen ya da diğer klasörlere bak. Yeni bağlantı istersen öncekiler geçersiz olur.
      </p>
      <button
        type="button"
        // disabled yerine aria-disabled: odak düğmede kalır, klavyeyle gezen kişi yerini kaybetmez
        onClick={sending || wait > 0 ? undefined : () => void resend()}
        aria-disabled={sending || wait > 0}
        aria-busy={sending}
        className={cx(buttonClass("outline", "md"), "mt-4 w-full")}
      >
        {sending ? "Gönderiliyor…" : wait > 0 ? `Yeniden göndermek için ${wait} sn` : "Bağlantıyı yeniden gönder"}
      </button>
      <p role="status" className={cx("mt-3", result?.ok ? "text-ink-2" : "font-medium text-no")}>
        {result?.text}
      </p>
    </div>
  );
}

type VerifyState = "ready" | "verified" | "invalid";

/* E-postadaki bağlantı açıldı: tek düğmeyle doğrula */
export function VerifyEmail({ token }: { token: string }) {
  const { loggedIn, refresh, setPreview } = useSession();
  const [state, setState] = useState<VerifyState>("ready");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  // Token bellekte tutulur, yalnızca istek gövdesiyle gönderilir.
  const verifyToken = useRef(token);

  // Plan 7.13: token tarayıcı geçmişinde kalmasın diye adres çubuğundan hemen silinir.
  useEffect(() => {
    if (token && window.location.search) window.history.replaceState(null, "", window.location.pathname);
  }, [token]);

  const verify = async () => {
    if (!verifyToken.current) return;
    if (PREVIEW) {
      setError("Doğrulanmadı: tasarım incelemesinde istek atılmaz.");
      return;
    }
    setSending(true);
    setError("");
    try {
      await api("/auth/verify-email", { method: "POST", body: { token: verifyToken.current } });
      setState("verified");
      // Bu tarayıcıda oturum açıksa "adresini doğrula" uyarısı kalksın.
      void refresh();
    } catch (e) {
      if (isDeadLink(e)) setState("invalid");
      else setError(errorText(e));
    }
    setSending(false);
  };

  const preview = (s: VerifyState) => {
    setState(s);
    setError("");
    if (s === "verified") setPreview("member");
  };

  return (
    <>
      {state === "ready" && (
        <>
          <StateMark icon="mail" tone="plain" />
          <h1 className="mt-6 text-3xl leading-tight font-semibold">E-posta adresini doğrula</h1>
          <p className="mt-2 text-ink-2">
            Bu adresin sana ait olduğunu onaylamak için düğmeye bas. Bağlantı bir kez kullanılabilir.
          </p>
          <button
            type="button"
            onClick={sending ? undefined : () => void verify()}
            aria-disabled={sending}
            aria-busy={sending}
            className={cx(buttonClass("primary", "lg"), "mt-8 w-full")}
          >
            {sending ? "Doğrulanıyor…" : "E-postamı doğrula"}
          </button>
          <p role="alert" className="mt-3 text-sm font-medium text-no">
            {error}
          </p>
          <p className="mt-6 text-sm text-ink-2">
            Bu hesabı sen açmadıysan bir şey yapmana gerek yok; adres doğrulanmadan hesap başvuru ve kayıt yapamaz.
          </p>
        </>
      )}

      {state === "verified" && (
        <AuthResult icon="check" tone="ok" title="E-postan doğrulandı">
          <p className="mt-2 text-ink-2">
            Artık topluluklara başvurabilir ve etkinliklere kayıt olabilirsin.
          </p>
          <ButtonLink href={loggedIn ? "/" : "/giris"} variant="primary" size="lg" className="mt-8 w-full">
            {loggedIn ? "Ana sayfaya git" : "Giriş yap"}
          </ButtonLink>
        </AuthResult>
      )}

      {state === "invalid" && (
        <AuthResult icon="close" tone="no" title="Bu bağlantı artık geçerli değil">
          <p className="mt-2 text-ink-2">
            Süresi dolmuş, daha önce kullanılmış ya da yerine yeni bir bağlantı istenmiş olabilir. Adresin zaten
            doğrulandıysa bir şey yapmana gerek yok.
          </p>
          {loggedIn ? (
            <ButtonLink href="/eposta-dogrula" variant="primary" size="lg" className="mt-8 w-full">
              Yeni bağlantı iste
            </ButtonLink>
          ) : (
            <>
              <ButtonLink href="/giris" variant="primary" size="lg" className="mt-8 w-full">
                Giriş yap
              </ButtonLink>
              <p className="mt-3 text-sm text-ink-2">Giriş yaptıktan sonra yeni bir doğrulama bağlantısı isteyebilirsin.</p>
            </>
          )}
        </AuthResult>
      )}

      {state !== "verified" && (
        <p className="mt-8 text-center text-sm">
          <Link href="/topluluklar" className="font-semibold text-ink-2 underline underline-offset-2">
            Topluluklara dön
          </Link>
        </p>
      )}

      <PreviewSwitch
        value={state}
        onChange={preview}
        options={[
          { value: "ready", label: "Bağlantı açıldı" },
          { value: "verified", label: "Doğrulandı" },
          { value: "invalid", label: "Geçersiz" },
        ]}
      />
    </>
  );
}
